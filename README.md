# Smart Transaction

SaaS multiempresa de controle de estoque para pequenos comércios. Next.js (App Router) + Supabase + Stripe.

## Rodando

```bash
cp .env.example .env.local   # preencha Supabase (URL + anon key + service role)
npm install
npm run dev
```

## Banco (Supabase)

Migrations em `supabase/migrations` (ordem numérica). Aplique com `supabase db push` ou pelo painel/MCP.
Depois gere os tipos: `npm run db:types` (local) ou, para o projeto remoto,
`npx supabase gen types typescript --project-id nanejhcwoojhcrjxqgrv > types/database.ts`.

**Projeto remoto:** `smart-transaction` (`nanejhcwoojhcrjxqgrv`, região `sa-east-1`) — URL
`https://nanejhcwoojhcrjxqgrv.supabase.co`. As migrations 01–07 já estão aplicadas nele, a Edge Function `daily-digest`
está publicada (`verify_jwt=false`; a autenticação é o `CRON_SECRET`) e o bucket `product-images` existe.

| Migration | Conteúdo |
| --- | --- |
| `…01_schema` | tabelas, enums, índices, `plan_limits` |
| `…02_functions` | `register_movement`, `reverse_movement`, `register_batch_movements`, `create_organization`, convites, papéis, auditoria, guardas |
| `…03_rls_views` | RLS em todas as tabelas, views do dashboard, KPIs, grants |
| `…04_storage` | bucket privado `product-images` + policies |
| `…05_access_team_digest` | `org_access`, `list_members`, `digest_targets` |
| `…06_harden_search_path` | `search_path` fixo nas 3 funções apontadas pelo advisor |
| `…07_user_delete_fks` | `created_by`/`invited_by` com `on delete set null` (excluir conta não trava) |

Princípios: saldo só muda pelas RPCs; `stock_movements` é imutável (correção = estorno); operador nunca recebe custo
(tabelas base bloqueadas, views com colunas de custo nulas); toda escrita checa assinatura (modo leitura).

### Testes de banco

```bash
npm run test:db    # sobe um Postgres temporário, aplica migrations e roda supabase/tests/*.sql
```

Cobre isolamento entre empresas, papéis, operador sem custo, saldo, estoque negativo, idempotência, estorno, lote atômico,
imutabilidade, trial vencido e limites de plano.

## Configurações externas

- **Auth**: ative e-mail+senha com confirmação e o provedor Google; Redirect URLs: `${SITE_URL}/auth/callback`.
- **Stripe**: crie 4 preços (Essencial/Equipe × mês/ano) e preencha `STRIPE_PRICE_*`; webhook em
  `${SITE_URL}/api/webhooks/stripe` com eventos `checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed`.
- **Resumo diário (P1)**: `supabase functions deploy daily-digest`, defina os secrets (`CRON_SECRET`, `RESEND_API_KEY`,
  `EMAIL_FROM`, `SITE_URL`) e agende de hora em hora com Supabase Cron chamando a função com `Authorization: Bearer $CRON_SECRET`.
  A função só envia às 7h locais da empresa e só se houver alertas.
- **Backups**: ative os backups diários no projeto Supabase.

## Qualidade

`npm run lint · typecheck · test · test:db · test:e2e` (CI em `.github/workflows/ci.yml`).
