# Fork eagleconnect do Mailflare

Versão modificada do [Mailflare](https://github.com/hieunc229/mailflare) (Copyright (C) 2026 Hieu Nguyen), mantida por
AJN Tech - John Lima para o e-mail `@eagleconnect.com.br`. Distribuída sob a mesma licença,
[GNU AGPL-3.0](LICENSE); o código-fonte desta versão é este repositório (branch `eagleconnect`).

## Modificações (AGPL-3.0, seção 5a)

| Data | Arquivo | O que mudou |
| --- | --- | --- |
| 2026-12-03 | `src/lib/licenses/service.ts` | `getLicenseEntitlements()`: gestão de contas ligada e **sem limite de contas** em qualquer instalação, com ou sem licença. As demais permissões (marca própria, caixas compartilhadas, encaminhamento) seguem a licença como no original. |
| 2026-12-03 | `tests/fork-unlimited-accounts.test.mjs` | Teste da mudança acima. |

Base: commit `4bfd814` do original (versão 0.5.7).

## Branches

- `main`: espelho do original (só recebe `git merge upstream/main`).
- `eagleconnect`: a nossa versão (padrão do repositório). Para trazer novidades do original:

```bash
git fetch upstream
git checkout main && git merge --ff-only upstream/main && git push origin main
git checkout eagleconnect && git merge main   # conferir FORK.md e o teste depois do merge
```

## Imagem e implantação

A imagem é construída na própria VM (aarch64, sem emulação) a partir de um commit desta branch e fica só na VM
(`mailflare-eagleconnect:<commit>`). GitHub Actions desligado neste fork. Operação da VM:
`D:\OneDrive\JLENNON\VPS_DOCKER\apps\mailflare\README.md`.
