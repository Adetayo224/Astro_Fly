-- Customer reviews written on the website. Shown publicly only after the team approves them.
-- Shared database: only astrofly_ objects are created.

create table if not exists public.astrofly_reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  -- Only the first name is ever shown publicly
  first_name text generated always as (split_part(btrim(name), ' ', 1)) stored,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  rating smallint not null check (rating between 1 and 5),
  message text not null check (char_length(btrim(message)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- One review per email per day (Lagos time)
  review_day date not null default ((now() at time zone 'Africa/Lagos')::date),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (email, review_day)
);
create index if not exists astrofly_reviews_status_idx on public.astrofly_reviews (status, created_at desc);

alter table public.astrofly_reviews enable row level security;

-- The public may add a review, but only as pending, for today, and not already reviewed
drop policy if exists "astrofly anyone can submit a review" on public.astrofly_reviews;
create policy "astrofly anyone can submit a review" on public.astrofly_reviews
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and review_day = (now() at time zone 'Africa/Lagos')::date
  );

-- The public may read approved reviews only; the team reads everything
drop policy if exists "astrofly approved reviews are public" on public.astrofly_reviews;
create policy "astrofly approved reviews are public" on public.astrofly_reviews
  for select to anon, authenticated
  using (status = 'approved' or public.astrofly_is_team());

drop policy if exists "astrofly team moderates reviews" on public.astrofly_reviews;
create policy "astrofly team moderates reviews" on public.astrofly_reviews
  for update to authenticated using (public.astrofly_is_team()) with check (public.astrofly_is_team());

drop policy if exists "astrofly team deletes reviews" on public.astrofly_reviews;
create policy "astrofly team deletes reviews" on public.astrofly_reviews
  for delete to authenticated using (public.astrofly_is_team());

-- Column privileges: the public can never read email addresses or full names, even of approved reviews
revoke all on public.astrofly_reviews from anon, authenticated;
grant select (id, first_name, rating, message, status, created_at) on public.astrofly_reviews to anon, authenticated;
grant insert (name, email, rating, message) on public.astrofly_reviews to anon, authenticated;
grant update (status, reviewed_by, reviewed_at), delete on public.astrofly_reviews to authenticated;
