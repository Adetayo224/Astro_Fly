-- Star ratings customers give after a completed booking: the website or app, their Flyer and their editor.
-- Shared database: only astrofly_ objects are created.

create table if not exists public.astrofly_booking_ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.astrofly_bookings (id) on delete cascade,
  site_rating smallint not null check (site_rating between 1 and 5),
  flyer_rating smallint check (flyer_rating between 1 and 5),
  flyer_partner_id uuid references public.astrofly_partners (id) on delete set null,
  flyer_name text,
  editor_rating smallint check (editor_rating between 1 and 5),
  editor_partner_id uuid references public.astrofly_partners (id) on delete set null,
  editor_name text,
  message text check (message is null or char_length(message) <= 500),
  -- The written review also goes to astrofly_reviews (pending approval) for the public site
  review_id uuid references public.astrofly_reviews (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists astrofly_booking_ratings_flyer_idx on public.astrofly_booking_ratings (flyer_partner_id);
create index if not exists astrofly_booking_ratings_editor_idx on public.astrofly_booking_ratings (editor_partner_id);

-- Written through server routes with the service role; only the team reads directly
alter table public.astrofly_booking_ratings enable row level security;
drop policy if exists "astrofly team reads ratings" on public.astrofly_booking_ratings;
create policy "astrofly team reads ratings" on public.astrofly_booking_ratings
  for select to authenticated using (public.astrofly_is_team());
