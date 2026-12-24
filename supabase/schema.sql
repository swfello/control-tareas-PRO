-- CONTROL DE TAREAS PRO · Esquema inicial para Supabase
-- Ejecuta todo este archivo en SQL Editor de tu proyecto.
create extension if not exists pgcrypto;

create table if not exists public.groups (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 grade text,
 subject text not null,
 teacher_name text,
 school text,
 created_at timestamptz not null default now()
);
create table if not exists public.students (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references auth.users(id) on delete cascade,
 group_id uuid not null references public.groups(id) on delete cascade,
 full_name text not null,
 student_number text,
 photo_url text,
 public_code text not null unique,
 created_at timestamptz not null default now()
);
create table if not exists public.tasks (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references auth.users(id) on delete cascade,
 group_id uuid not null references public.groups(id) on delete cascade,
 title text not null,
 description text,
 assigned_date date not null,
 due_date date,
 created_at timestamptz not null default now()
);
create table if not exists public.deliveries (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references auth.users(id) on delete cascade,
 task_id uuid not null references public.tasks(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 delivered_at timestamptz not null default now(),
 unique(task_id,student_id)
);
create index if not exists idx_students_group on public.students(group_id);
create index if not exists idx_tasks_group_date on public.tasks(group_id,assigned_date);
create index if not exists idx_deliveries_student on public.deliveries(student_id);

alter table public.groups enable row level security;
alter table public.students enable row level security;
alter table public.tasks enable row level security;
alter table public.deliveries enable row level security;

drop policy if exists "teacher groups access" on public.groups;
create policy "teacher groups access" on public.groups for all to authenticated using (teacher_id=auth.uid()) with check (teacher_id=auth.uid());
drop policy if exists "teacher students access" on public.students;
create policy "teacher students access" on public.students for all to authenticated using (teacher_id=auth.uid()) with check (teacher_id=auth.uid());
drop policy if exists "teacher tasks access" on public.tasks;
create policy "teacher tasks access" on public.tasks for all to authenticated using (teacher_id=auth.uid()) with check (teacher_id=auth.uid());
drop policy if exists "teacher deliveries access" on public.deliveries;
create policy "teacher deliveries access" on public.deliveries for all to authenticated using (teacher_id=auth.uid()) with check (teacher_id=auth.uid());

-- Bucket público para fotos de perfil. Las rutas se guardan bajo el UUID del docente.
insert into storage.buckets(id,name,public) values('student-photos','student-photos',true)
on conflict(id) do update set public=true;
drop policy if exists "teacher upload student photos" on storage.objects;
create policy "teacher upload student photos" on storage.objects for insert to authenticated
with check (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "teacher delete student photos" on storage.objects;
create policy "teacher delete student photos" on storage.objects for delete to authenticated
using (bucket_id='student-photos' and (storage.foldername(name))[1]=auth.uid()::text);

-- Consulta pública limitada: el alumno solo obtiene su resumen del mes mediante un código aleatorio.
-- No expone matrícula, fotografía, email ni registros de otros alumnos.
create or replace function public.student_month_summary(p_code text,p_month text)
returns table(student_name text,group_name text,subject text,total_tasks bigint,delivered_count bigint,compliance integer)
language sql security definer set search_path=public
as $$
 with target as (
   select s.id,s.full_name,s.group_id,g.name as gname,g.subject
   from public.students s join public.groups g on g.id=s.group_id
   where upper(s.public_code)=upper(p_code)
   limit 1
 ), monthly_tasks as (
   select t.id from public.tasks t join target x on x.group_id=t.group_id
   where to_char(t.assigned_date,'YYYY-MM')=p_month
 ), delivered as (
   select count(*)::bigint n from public.deliveries d join monthly_tasks mt on mt.id=d.task_id join target x on x.id=d.student_id
 )
 select x.full_name,x.gname,x.subject,
   (select count(*) from monthly_tasks),
   (select n from delivered),
   case when (select count(*) from monthly_tasks)=0 then 0
   else round((select n from delivered)*100.0/(select count(*) from monthly_tasks))::integer end
 from target x;
$$;
revoke all on function public.student_month_summary(text,text) from public;
grant execute on function public.student_month_summary(text,text) to anon,authenticated;

-- Recomendación: crea el usuario docente desde Authentication > Users.
-- La clave anon/public se puede usar en el frontend; NUNCA pongas service_role en config.js.
