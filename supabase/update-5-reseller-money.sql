-- =========================================================
-- TREDO — Update 5: Reseller payment system
-- SQL Editor → New query → paste → Run (ekbar)
-- Safe: shudhu notun column add hoy. Purono order shob "commission" system e thakbe.
-- =========================================================

-- Prottek reseller order e: taka kivabe hishab hobe
--   commission              = COD ami pai, reseller ke commission dei (purono system)
--   reseller_price          = reseller amake shudhu reseller price × qty dibe
--   reseller_price_delivery = reseller price × qty + delivery charge dibe
--   full_cod                = reseller customer theke puro COD tule amake dibe
alter table orders add column if not exists reseller_mode text not null default 'commission';
alter table orders drop constraint if exists orders_reseller_mode_check;
alter table orders add constraint orders_reseller_mode_check
  check (reseller_mode in ('commission','reseller_price','reseller_price_delivery','full_cod'));

-- Reseller er default system (reseller panel theke order dile eta boshe)
alter table resellers add column if not exists default_mode text not null default 'commission';
alter table resellers drop constraint if exists resellers_default_mode_check;
alter table resellers add constraint resellers_default_mode_check
  check (default_mode in ('commission','reseller_price','reseller_price_delivery','full_cod'));

-- Payment er dik:  out = ami reseller ke dilam,  in = reseller amake dilo
alter table reseller_payouts add column if not exists direction text not null default 'out';
alter table reseller_payouts drop constraint if exists reseller_payouts_direction_check;
alter table reseller_payouts add constraint reseller_payouts_direction_check check (direction in ('out','in'));
