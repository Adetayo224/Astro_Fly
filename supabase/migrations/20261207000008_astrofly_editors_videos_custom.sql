-- Video editors, raw and edited video links on bookings, and custom (negotiated) bookings.
-- Shared database: only astrofly_ objects are changed.

-- Editors join the partner network as a third kind ------------------------------------------
alter table public.astrofly_partners drop constraint if exists astrofly_partners_kind_check;
alter table public.astrofly_partners
  add constraint astrofly_partners_kind_check check (kind in ('owner', 'flyer', 'editor'));
alter table public.astrofly_partners
  add column if not exists editing_tools text[] not null default '{}';

alter table public.astrofly_assignments drop constraint if exists astrofly_assignments_role_check;
alter table public.astrofly_assignments
  add constraint astrofly_assignments_role_check check (role in ('owner', 'flyer', 'editor'));

alter table public.astrofly_messages drop constraint if exists astrofly_messages_audience_check;
alter table public.astrofly_messages
  add constraint astrofly_messages_audience_check
  check (audience in ('one', 'owners', 'flyers', 'editors', 'state', 'everyone'));

-- Bookings: editing, video links and custom bookings ------------------------------------------
alter table public.astrofly_bookings
  add column if not exists needs_editor boolean not null default false,
  add column if not exists editor_name text,
  add column if not exists raw_video_url text check (raw_video_url is null or raw_video_url ~ '^https?://'),
  add column if not exists raw_video_at timestamptz,
  add column if not exists raw_video_by text,
  add column if not exists edited_video_url text check (edited_video_url is null or edited_video_url ~ '^https?://'),
  add column if not exists edited_video_at timestamptz,
  add column if not exists edited_video_by text,
  add column if not exists is_custom boolean not null default false,
  add column if not exists custom_amount integer check (custom_amount is null or custom_amount > 0);

-- Custom bookings are agreed in person and may not name a catalogue drone
alter table public.astrofly_bookings alter column drone_slug drop not null;

-- Bookings that already asked for an edited video or reel need an editor
update public.astrofly_bookings
  set needs_editor = true
  where needs_editor = false and deliverables && array['edited_video', 'social_reel'];
