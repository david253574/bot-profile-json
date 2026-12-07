-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.pending_accounts (
    id bigserial primary key,
    user_token text not null,
    username text not null,
    password text default '',
    phone text default '',
    full_name text default '',
    auth_token text default '',
    ct0 text default '',
    synced boolean not null default false,
    created_at timestamptz not null default now()
);

create index if not exists idx_pending_accounts_token_synced
    on public.pending_accounts (user_token, synced, created_at);

-- Keep RLS enabled with no public policies so only Vercel (using SUPABASE_SERVICE_KEY) can access it
alter table public.pending_accounts enable row level security;
