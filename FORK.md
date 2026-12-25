# Fork eagleconnect do Mailflare

Versão modificada do [Mailflare](https://github.com/coworkinc/mailflare) (antes `hieunc229/mailflare`; Copyright (C) 2026
Hieu Nguyen), mantida por AJN Tech - John Lima para o e-mail `@eagleconnect.com.br`. Distribuída sob a mesma licença,
[GNU AGPL-3.0](LICENSE); o código-fonte desta versão é este repositório (branch `eagleconnect`). Os aplicativos e plugins
(e-mail, agenda, drive...) são os oficiais, sem modificação, baixados no build de `github.com/coworkinc/plugin-<id>` nas
versões exatas do `mailflare.config.json`.

## Modificações (AGPL-3.0, seção 5a)

| Data | Arquivo | O que mudou |
| --- | --- | --- |
| 2026-12-03, 2026-12-25 | `src/lib/licenses/service.ts` | `getLicenseEntitlements()`: gestão de contas ligada e **sem limite de contas** em qualquer instalação, com ou sem licença. As demais permissões (marca própria, caixas compartilhadas, encaminhamento) seguem a licença como no original. Em 25/12 a mudança virou a função `withForkAccounts()`, que envolve o resultado do original sem alterar as linhas dele. |
| 2026-12-03 | `tests/fork-unlimited-accounts.test.mjs` | Teste da mudança acima. |
| 2026-12-03, 2026-12-25 | `tests/account-alias-selection.test.mjs` | Os 2 testes do original que verificavam a trava de licença para contas passam a verificar o comportamento do fork (autorização de admin continua exigida), inclusive os planos Team (20 contas) e Business da 0.6.2. |
| 2026-12-25 | `tests/mcp-bulk-accounts.test.mjs` | O teste das ferramentas MCP de contas em massa (novas na 0.6.5) que exigia licença passa a verificar que elas funcionam sem licença; a exigência de permissão de administrador continua. |
| 2026-12-25 | `tests/fork-mailbox-settings.test.mjs`, `tests/fork-expected-failures.txt` | O teste das caixas de outras contas foi para o repositório do app de e-mail (`plugin-app-email`), que não é nosso: ele fica na lista de falhas esperadas e o comportamento do fork é verificado aqui. Substitui a mudança de 2026-12-03 em `tests/mailbox-settings-management.test.mjs`, arquivo que o original removeu. |
| 2026-12-25 | `Dockerfile` | Copia `scripts/plugin-version-prompt-utils.mjs` antes de baixar os plugins: a 0.6.5 do original esqueceu esse arquivo e a imagem não era construída. Remover quando o original corrigir. |
| 2026-12-25 | `src/design-system/primitives/dialog-replace-host.ts` | `"use client"` no topo: sem ele o build Node/Docker da 0.6.5 para com erro (o oficial só publica pelo build da Cloudflare). Remover quando o original corrigir. |
| 2026-12-03 | `README.md`, `FORK.md` | Aviso de versão modificada e este registro. |

## Base

| Data | Original | Commit |
| --- | --- | --- |
| 2026-12-25 | 0.6.5 + 3 commits (versões corrigidas dos apps e acerto de testes) | `6bd59fee` |
| 2026-12-03 | 0.5.7 | `4bfd8143` |

## Testes

O original costuma ter falhas próprias. A conferência roda `tsc`, testes (do núcleo e dos plugins) e lint duas vezes, com
e sem as nossas mudanças, e só aprova se o fork não acrescentar nenhuma falha além das de `tests/fork-expected-failures.txt`.

## Branches

- `main`: espelho do original (só recebe `git merge --ff-only upstream/main`).
- `eagleconnect`: a nossa versão (padrão do repositório). Cada atualização é um merge de `main`, nunca rebase:

```bash
git remote set-url upstream https://github.com/coworkinc/mailflare.git
git fetch upstream --tags
git checkout main && git merge --ff-only upstream/main && git push origin main
git checkout -b upgrade-vX.Y.Z eagleconnect && git merge --no-ff main   # preservar as modificações da tabela acima
```

## Imagem e implantação

A imagem é construída na própria VM (aarch64, sem emulação) a partir de um commit desta branch e fica só na VM
(`mailflare-eagleconnect:<commit>`). GitHub Actions desligado neste fork. Operação da VM:
`D:\OneDrive\JLENNON\VPS_DOCKER\apps\mailflare\README.md`.
