# êvi

Aplicação independente de participação cívica para o concelho de Castelo de Vide.
«Viu um problema? êvi» — https://castelodevide.org

React, TanStack Start, Tailwind e Supabase (Lovable Cloud).

## Desenvolvimento

```sh
bun install
bun run dev
bun run typecheck
bun run build
```

## Variáveis do servidor

| Nome | Para que serve | Obrigatória |
|---|---|---|
| `SUPABASE_URL` | Endereço da base de dados | Sim |
| `SUPABASE_PUBLISHABLE_KEY` | Leitura pública | Sim |
| `SUPABASE_SERVICE_ROLE_KEY` | Registar participações (secreta) | Sim |
| `RESEND_API_KEY` | Enviar emails (secreta) | Sim, para enviar |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Verificação anti-spam (definir as duas) | Recomendadas |
| `VI_SENDER_DOMAIN` | Domínio do remetente; por omissão `castelodevide.org` | Não |
| `VI_REPLY_TO` | Respostas a participações anónimas; por omissão `ocorrencias@castelodevide.org` | Não |
| `VI_ADMIN_EMAIL` | Quem recebe o aviso de cada participação; por omissão `castelovidense@gmail.com` | Não |
| `VI_SITE_URL` | Endereço usado nos emails; por omissão `https://castelodevide.org` | Não |

A Lovable define as três primeiras. Noutro alojamento têm de ser configuradas à mão.

## Tarefas comuns

- **Gestão:** `/gestao`. A ligação de entrada vai para `VI_ADMIN_EMAIL` e dura 15 minutos; a sessão dura 12 horas. Mudar `VI_ADMIN_EMAIL` termina todas as sessões. As competências das entidades mudam-se aí; a regra está em `src/lib/routing.ts`.
- **Ocultar uma participação do mapa:** abrir a ligação «Ver ou ocultar do mapa» do email de aviso.
- **Mudar o email de uma entidade:** tabela `authorities`, coluna `email`.
- **Dados pessoais:** nome, email, ficheiros e cópias dos emails são apagados 12 meses depois,
  a seguir às visitas ao mapa e aos envios (`src/lib/retention.server.ts`).
- **Envios falhados:** voltam a ser tentados depois do próximo envio bem-sucedido, durante 30 dias.
- **Limites das freguesias:** os reais estão na tabela `parishes`. A migração inicial só tem
  retângulos provisórios; ao recriar a base de dados, é preciso importar os limites (CAOP).
