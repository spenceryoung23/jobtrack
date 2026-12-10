-- Receipts can be returns (money back), and can belong to the truck instead of a job.
alter table public.receipts
  add column kind text not null default 'purchase' check (kind in ('purchase', 'return')),
  alter column job_id drop not null;
-- A null job_id means a truck receipt; the (job_id, company_id) foreign key is skipped when job_id is null.
