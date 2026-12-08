-- Smart Transaction · permite excluir a conta de um usuário sem travar em autoria de empresa/convite
alter table public.organizations drop constraint organizations_created_by_fkey,
  add constraint organizations_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.invitations drop constraint invitations_invited_by_fkey,
  add constraint invitations_invited_by_fkey foreign key (invited_by) references auth.users (id) on delete set null;
