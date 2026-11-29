-- Trusted private operator only; never granted to browser roles or gateway operations.
begin;
grant insert on public.pd3_rank_versions,public.pd3_rank_days to service_role;
grant update(active) on public.pd3_rank_days to service_role;
commit;
