# Human Track

[Usar no navegador](https://g0dswer.github.io/human-track/) · [Versões Android](https://github.com/g0dswer/human-track/releases) · [Catálogo e fontes](CATALOG.md) · [English](#english)

Aplicativo aberto de automonitoramento e mensuração, sem conta, cobrança, servidor clínico ou telemetria. A instalação é opcional. O primeiro acesso à versão web baixa os arquivos estáticos. Depois que o cache é instalado, a aplicação funciona offline. O código é MIT. Cada instrumento mantém as próprias condições de uso.

## Experimente

1. No modo **Profissional**, cadastre um pseudônimo em **Novo paciente**. Selecione a escala e gere um link ou QR. Gráficos ficam ocultos para o respondente por padrão.
2. Abra o link em outro dispositivo ou perfil do navegador. Toque em **Importar**, responda e escreva um recado se desejar. Compartilhe a resposta concluída.
3. No dispositivo original, use **Importar retorno**. O identificador da atribuição liga o retorno ao paciente. Para diário ou escala avulsa, selecione a pessoa. O painel calcula os resultados e exporta PDF.
4. No modo **Paciente**, registre humor, pensamentos ou impulsos. Filtre e compartilhe apenas o período desejado. Em **Metas**, escolha o nível acordado e devolva a atualização.

As escalas têm idiomas próprios. Leia as instruções do instrumento. O app não diagnostica, não substitui avaliação clínica, não é dispositivo médico e não monitora emergências. Nenhum alerta é entregue automaticamente. No Brasil, [CVV 188 e SAMU 192](https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/suicidio-prevencao/suicidio-prevencao). Os telefones podem ser ajustados em Perfil.

## Dados e privacidade

- Em **Perfil**, defina uma senha local antes de inserir dados sensíveis. A proteção é opcional. Os dois modos pertencem ao mesmo usuário do dispositivo. Use perfis de navegador separados quando mais de uma pessoa utilizar o aparelho. O bloqueio ocorre após cinco minutos de inatividade com senha ativa.
- A senha protege o conteúdo local com AES-256-GCM e PBKDF2-SHA256 com 600 mil iterações, sal de 16 bytes e IV aleatório de 12 bytes. Use senha longa. A senha local não protege automaticamente exportações. Para enviar um pacote protegido, digite outra senha e toque em **Criptografar**. Combine a senha de forma independente. Sem ela não há recuperação.
- O fragmento do link contém o pacote. Compressão não é sigilo. Quem recebe um link sem senha, PDF, CSV ou JSON pode ler os dados. Para pacotes grandes prefira arquivo. Verifique o remetente antes da importação. Não há verificação de identidade entre dispositivos. A visibilidade de gráficos é uma preferência de exibição, pois o dispositivo tem as respostas e as regras de correção.
- Um grupo anônimo não solicita nome. Texto livre, canal de envio e grupos pequenos podem permitir identificação. PDFs de grupo usam somente agregados. Evite nomes e outros identificadores em recados.
- Faça **backup criptografado** antes de limpar o navegador, trocar de aparelho ou desinstalar. Restaurar um backup substitui os dois modos. Apagar dados locais não remove cópias exportadas. Mantenha somente uma aba de edição por vez.

## Desenvolvimento

Node 22.16+ e npm. Não são necessários tokens ou serviços contratados.

```sh
npm ci
npm test -- --coverage
npm run build
npm run preview
```

Para editar use `npm run dev`. Os testes E2E locais usam Chrome instalado com `npx playwright test`. No CI o navegador é Chromium. Para empacotar, faça o build web e execute `npx cap sync android` ou `npx cap sync ios`. Use Android Studio com JDK 21 e SDK 35, ou Xcode com CocoaPods no macOS. Para instalar sem loja no iPhone, abra o site no Safari e adicione à Tela de Início. O build para aparelho nativo depende da assinatura do proprietário.

O fluxo em `.github/workflows/ci.yml` testa PRs, publica a PWA via GitHub Pages na main, verifica o simulador iOS e anexa um APK a Releases em tags v*. Sem os quatro segredos de assinatura indicados no workflow, o artefato tem assinatura de depuração e é destinado a testes. Configure Pages com origem GitHub Actions em um fork e ajuste a URL pública nativa em `src/main.tsx`.

### Estrutura

| Caminho | Função |
| --- | --- |
| src/vault.ts e src/types.ts | Esquema v1 e validação Zod. Snapshot transacional no IndexedDB com Dexie ou SQLite nativo. Atribuições preservam a versão da escala. Cada modo mantém seus próprios registros, metas e respostas. |
| instruments/ e src/engine.ts | JSON Schema, instrumentos e correção local |
| src/Patient.tsx e src/Clinical.tsx | Experiências de paciente e profissional |
| src/Editor.tsx e src/gas.ts | Editor de escalas, GAS e estatística descritiva |
| src/main.tsx e offline.mjs | Perfil, compartilhamento e cache estático |
| android/ e ios/ | Projetos Capacitor |
| tests/ e e2e/ | Testes de matemática, armazenamento e navegação |

Veja [como contribuir](CONTRIBUTING.md). Esta é uma versão experimental. Cobertura de testes não constitui validação clínica das escalas ou das traduções.

## English

Human Track is a local-first measurement and mood tracking application. [Open the web app](https://g0dswer.github.io/human-track/) and select **Settings → Language → English**. No account, subscription or clinical server is required. Install the PWA from your browser for offline use. Instrument languages and permissions are listed in the [catalog](CATALOG.md).

In professional mode, create a patient alias, choose an instrument and share a link, QR code or file. On a separate device, import the link, complete the questionnaire and share the response back. Import that response on the original device to review results. No automatic delivery or live monitoring takes place.

Set a local password before storing sensitive information. Both modes share one vault. Use separate browser profiles for different users. Encrypt backups and exchange packets separately, share passwords out of band and keep backups before clearing storage. Unencrypted links, files and reports are readable by their recipients. Restoring a backup replaces both modes. There is no password recovery. This is not a medical device, diagnostic tool or emergency service.

For development use the commands above. Android requires JDK 21 and SDK 35. Native iOS builds require Xcode and CocoaPods. The application code is MIT licensed. Individual measures retain their respective terms.
