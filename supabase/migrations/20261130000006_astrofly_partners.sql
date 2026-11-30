-- Drone owners and Flyers (partner network), job assignments, payouts and admin messages.
-- The database is shared with other Samfred apps, so every object is prefixed with astrofly_
-- and nothing outside Astro_Fly is changed.

-- Owners and Flyers ---------------------------------------------------------------------
create table if not exists public.astrofly_partners (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('owner', 'flyer')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'suspended', 'removed')),
  user_id uuid references auth.users (id) on delete set null,

  full_name text not null,
  email text not null check (email = lower(email)),
  phone text not null,
  whatsapp text not null,
  state text not null,
  city text not null,
  address text not null,

  bank_name text not null,
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name text not null,

  -- Flyer details
  years_experience integer check (years_experience is null or years_experience between 0 and 60),
  drones_can_fly text[] not null default '{}',
  other_drones text,
  id_front_path text,
  id_back_path text,
  licence_path text,
  passport_path text,
  portfolio_url text,

  note text,
  unavailable_dates date[] not null default '{}',
  rejection_reason text,
  admin_note text,
  terms_accepted_at timestamptz not null default now(),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One live application per email for each kind. Rejected or removed people may apply again.
create unique index if not exists astrofly_partners_live_email_idx
  on public.astrofly_partners (kind, email) where status not in ('rejected', 'removed');
create index if not exists astrofly_partners_status_idx on public.astrofly_partners (kind, status);
create index if not exists astrofly_partners_state_idx on public.astrofly_partners (state);
create index if not exists astrofly_partners_user_idx on public.astrofly_partners (user_id);

drop trigger if exists astrofly_partners_touch on public.astrofly_partners;
create trigger astrofly_partners_touch before update on public.astrofly_partners
  for each row execute function public.astrofly_touch_updated_at();

-- Drones that owners enrol --------------------------------------------------------------
create table if not exists public.astrofly_partner_drones (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.astrofly_partners (id) on delete cascade,
  -- Catalogue model, or null while it is an "Others" drone not yet in the catalogue
  drone_slug text references public.astrofly_drones (slug) on update cascade on delete set null,
  other_model text,
  photos text[] not null default '{}',
  serial_number text not null,
  batteries integer not null check (batteries between 0 and 50),
  condition text not null,
  ncaa_number text,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (drone_slug is not null or other_model is not null)
);
create index if not exists astrofly_partner_drones_partner_idx on public.astrofly_partner_drones (partner_id);
create index if not exists astrofly_partner_drones_slug_idx on public.astrofly_partner_drones (drone_slug);

drop trigger if exists astrofly_partner_drones_touch on public.astrofly_partner_drones;
create trigger astrofly_partner_drones_touch before update on public.astrofly_partner_drones
  for each row execute function public.astrofly_touch_updated_at();

-- Drones Astro_Fly owns itself, counted with owner drones for "N available"
alter table public.astrofly_drones
  add column if not exists fleet_count integer not null default 0 check (fleet_count between 0 and 1000);
update public.astrofly_drones set fleet_count = 1 where status = 'available' and fleet_count = 0;

-- Bank detail changes wait for admin approval -------------------------------------------
create table if not exists public.astrofly_bank_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.astrofly_partners (id) on delete cascade,
  bank_name text not null,
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists astrofly_bank_requests_partner_idx on public.astrofly_bank_requests (partner_id);

-- Jobs: an owner or Flyer assigned to a booking -----------------------------------------
create table if not exists public.astrofly_assignments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.astrofly_bookings (id) on delete cascade,
  partner_id uuid not null references public.astrofly_partners (id) on delete cascade,
  role text not null check (role in ('owner', 'flyer')),
  partner_drone_id uuid references public.astrofly_partner_drones (id) on delete set null,
  status text not null default 'assigned'
    check (status in ('assigned', 'accepted', 'declined', 'completed', 'cancelled')),
  fee integer check (fee is null or fee >= 0),
  decline_reason text,
  assigned_by text,
  responded_at timestamptz,
  completed_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists astrofly_assignments_booking_idx on public.astrofly_assignments (booking_id);
create index if not exists astrofly_assignments_partner_idx on public.astrofly_assignments (partner_id);

drop trigger if exists astrofly_assignments_touch on public.astrofly_assignments;
create trigger astrofly_assignments_touch before update on public.astrofly_assignments
  for each row execute function public.astrofly_touch_updated_at();

-- Money paid out to owners and Flyers ----------------------------------------------------
create table if not exists public.astrofly_payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.astrofly_partners (id) on delete cascade,
  assignment_id uuid references public.astrofly_assignments (id) on delete set null,
  amount integer not null check (amount > 0),
  paid_on date not null,
  reference text not null,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists astrofly_payouts_partner_idx on public.astrofly_payouts (partner_id);

-- Log of emails the team sends from the dashboard ---------------------------------------
create table if not exists public.astrofly_messages (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('one', 'owners', 'flyers', 'state', 'everyone')),
  target text,
  subject text not null,
  body text not null,
  recipients integer not null default 0,
  failed integer not null default 0,
  sent_by text,
  created_at timestamptz not null default now()
);

-- Row Level Security ------------------------------------------------------------------------
-- The app reads and writes through server routes with the service role key and checks access
-- itself. These policies only let the team, or the person themselves, read rows directly.
alter table public.astrofly_partners enable row level security;
alter table public.astrofly_partner_drones enable row level security;
alter table public.astrofly_bank_requests enable row level security;
alter table public.astrofly_assignments enable row level security;
alter table public.astrofly_payouts enable row level security;
alter table public.astrofly_messages enable row level security;

create or replace function public.astrofly_my_partner_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.astrofly_partners where user_id = auth.uid() and status in ('approved', 'suspended');
$$;

drop policy if exists "astrofly partners read" on public.astrofly_partners;
create policy "astrofly partners read" on public.astrofly_partners
  for select to authenticated using (public.astrofly_is_team() or user_id = auth.uid());

drop policy if exists "astrofly partner drones read" on public.astrofly_partner_drones;
create policy "astrofly partner drones read" on public.astrofly_partner_drones
  for select to authenticated
  using (public.astrofly_is_team() or partner_id in (select public.astrofly_my_partner_ids()));

drop policy if exists "astrofly bank requests read" on public.astrofly_bank_requests;
create policy "astrofly bank requests read" on public.astrofly_bank_requests
  for select to authenticated
  using (public.astrofly_is_team() or partner_id in (select public.astrofly_my_partner_ids()));

drop policy if exists "astrofly assignments read" on public.astrofly_assignments;
create policy "astrofly assignments read" on public.astrofly_assignments
  for select to authenticated
  using (public.astrofly_is_team() or partner_id in (select public.astrofly_my_partner_ids()));

drop policy if exists "astrofly payouts read" on public.astrofly_payouts;
create policy "astrofly payouts read" on public.astrofly_payouts
  for select to authenticated
  using (public.astrofly_is_team() or partner_id in (select public.astrofly_my_partner_ids()));

drop policy if exists "astrofly messages read" on public.astrofly_messages;
create policy "astrofly messages read" on public.astrofly_messages
  for select to authenticated using (public.astrofly_is_team());

-- Storage ----------------------------------------------------------------------------------
-- Private: IDs, licences, passport photos and drone photos. Files sit in a folder named after
-- the partner id, so only the team and that person can read them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('astrofly-partners', 'astrofly-partners', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

-- Public: photos of drones the team adds to the catalogue
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('astrofly-catalogue', 'astrofly-catalogue', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "astrofly partner files read" on storage.objects;
create policy "astrofly partner files read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'astrofly-partners'
    and (
      public.astrofly_is_team()
      or (storage.foldername(name))[1] in (select id::text from public.astrofly_my_partner_ids() as id)
    )
  );
