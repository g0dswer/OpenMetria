# OpenMetria

[Usar no navegador](https://g0dswer.github.io/OpenMetria/) · [Versões Android](https://github.com/g0dswer/OpenMetria/releases) · [Catálogo e fontes](CATALOG.md) · [English](#english)

Aplicativo aberto de automonitoramento e mensuração, sem conta, cobrança, servidor clínico ou telemetria. A instalação é opcional. O primeiro acesso à versão web baixa os arquivos estáticos. Depois que o cache é instalado, a aplicação funciona offline. O código é MIT. Cada instrumento mantém as próprias condições de uso.

## Android

Antes de substituir uma versão de teste com assinatura debug, salve um **backup criptografado fora do aplicativo** e guarde a senha. A troca de assinatura exige desinstalar o APK anterior e apaga o armazenamento local. Instale o APK de distribuição e restaure o backup. O PDF não substitui o backup. A PWA não precisa dessa migração.

O certificado Android de distribuição tem SHA-256 `bc4d4493a7c89861a99dc16ee06c81f9b1efd2b0dfb5b529afbdf36f44aba95f`. O fluxo oficial confere o certificado antes de publicar.

## Experimente

1. No modo **Profissional**, cadastre um pseudônimo em **Novo paciente**. Selecione a escala e gere um link ou QR. Gráficos ficam ocultos para o respondente por padrão.
2. Abra o link em outro dispositivo ou perfil do navegador. Toque em **Importar**, responda e escreva um recado se desejar. Compartilhe a resposta concluída.
3. No dispositivo original, use **Importar retorno**. O identificador da atribuição liga o retorno ao paciente. Para diário ou escala avulsa, selecione a pessoa. O painel calcula os resultados e exporta PDF.
4. No modo **Paciente**, registre humor, pensamentos ou impulsos. Filtre e compartilhe apenas o período desejado. Em **Metas**, escolha o nível acordado e devolva a atualização.

### Acompanhamento do paciente no modo profissional

Ao selecionar um paciente, o painel mostra os últimos registros, os medicamentos em uso e seis seções.

- **Resumo**: pontos de atenção, linha do tempo e relatório PDF. Medicamentos entram no PDF por padrão e a formulação só entra se for marcada.
- **Humor**: gráfico de oscilação de −5 a +5 em 3, 6 ou 12 meses, com faixa de eutimia de −1 a +1, episódios, início de medicamentos e horas de sono. Use **Registrar humor** e **Registrar episódio**. O paciente pode informar oscilação e sono no próprio diário e devolver os registros. Registros do paciente não são editáveis pelo profissional.
- **Medicamentos**: nome, dose informada, início e término. O aplicativo não prescreve nem verifica doses ou interações.
- **Escalas**: envio, gráficos, comparação e metas GAS.
- **Formulação**: modelo dos 5 Ps, salvo enquanto você digita.
- **IA**: prepara um texto sem nome e com datas relativas para copiar. O aplicativo não se conecta a nenhum serviço de IA. Colar o texto em um serviço externo tira os dados do dispositivo. Avalie autorização, LGPD e risco de reidentificação.

A escala de oscilação e a escala de cinco rostos são diferentes e não são convertidas entre si. As faixas e o destaque de sono abaixo de 5 h são recursos visuais, sem validação diagnóstica. Veja as [fontes](CATALOG.md#acompanhamento-longitudinal). Backups antigos continuam compatíveis. Não restaure um backup novo em uma versão antiga do aplicativo, pois ela descarta esses campos.

### Relatório de evolução do paciente

Em **Instrumentos → Exportar evolução em PDF**, escolha 7, 30 ou 90 dias ou informe datas inclusivas. Escolha dia ou semana e marque os questionários desejados. A lista mostra quantas respostas foram concluídas e os escores inicial e final. No celular, use o menu de compartilhamento disponível no sistema. No navegador, é possível baixar o PDF e anexá-lo manualmente.

O gráfico usa a última resposta dentro de cada intervalo no horário local. A semana começa na segunda-feira. Um traço indica ausência de resposta. Os gráficos mostram até 14 intervalos por bloco e omitem blocos inteiros sem respostas. A variação usa o primeiro e o último ponto de todo o período. Um ponto isolado não produz variação.

O relatório é gerado offline e contém títulos, datas e escores. Confira os títulos personalizados antes de compartilhar. Ele não inclui nome cadastrado, recados, textos livres, rascunhos, grupos, informantes ou instrumentos com gráfico oculto. Novos questionários iniciados por conta própria têm gráfico habilitado. As permissões anteriores são mantidas. **O PDF não tem senha.** O botão PDF ao lado de uma resposta individual gera outro documento, com os detalhes daquela resposta.

As escalas têm idiomas próprios. Leia as instruções do instrumento. O app não diagnostica, não substitui avaliação clínica, não é dispositivo médico e não monitora emergências. Nenhum alerta é entregue automaticamente. No Brasil, [CVV 188 e SAMU 192](https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/suicidio-prevencao/suicidio-prevencao). Os telefones podem ser ajustados em Perfil.

## Biometria e chave de acesso

1. Abra **Perfil → Meus dados** e defina uma senha local para os dois modos. Se já usa senha, mantenha a atual.
2. Digite a senha local novamente e escolha **Ativar biometria** no Android ou iOS. Confirme com a biometria do aparelho. Use apenas um aparelho cujas biometrias cadastradas sejam de pessoas autorizadas a acessar os dados.
3. No navegador, o botão **Ativar chave de acesso** requer um autenticador de plataforma com [WebAuthn PRF](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions). O navegador pode pedir a verificação duas vezes e pode usar PIN ou biometria. Se faltar suporte, use a senha local.
4. Toque no cadeado e escolha o atalho ou informe a senha. Após mudanças nas biometrias cadastradas, pode ser necessário entrar com a senha, desativar e ativar o atalho novamente.

O atalho dá acesso à chave do cofre. No Android a chave é protegida pelo [Android Keystore com autenticação biométrica](https://developer.android.com/identity/sign-in/biometric-auth). No iOS fica no [Keychain vinculado ao conjunto biométrico atual](https://developer.apple.com/documentation/security/secaccesscontrolcreateflags/biometrycurrentset). No navegador a chave é cifrada com o segredo obtido por PRF. O aplicativo não recebe a impressão digital nem a imagem do rosto. A senha local continua necessária em outro aparelho. A troca da senha desativa o atalho. Desativá-lo no navegador remove o vínculo local, mas a credencial pode permanecer no gerenciador de chaves. Backups não incluem o atalho.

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

O fluxo em `.github/workflows/ci.yml` testa PRs, publica a PWA via GitHub Pages na main, verifica o simulador iOS e anexa um APK a Releases em tags v*. Em forks sem os quatro segredos de assinatura indicados no workflow, o artefato tem assinatura de depuração e é destinado a testes. O fluxo verifica a assinatura com apksigner e publica o SHA-256 junto ao APK. Configure Pages com origem GitHub Actions em um fork e ajuste a URL pública nativa em `src/main.tsx`.

### Estrutura

| Caminho | Função |
| --- | --- |
| src/vault.ts e src/types.ts | Esquema v1 e validação Zod. Snapshot transacional no IndexedDB com Dexie ou SQLite nativo. Atribuições preservam a versão da escala. Cada modo mantém seus próprios registros, metas e respostas. |
| instruments/ e src/engine.ts | JSON Schema, instrumentos e correção local |
| src/Patient.tsx e src/Clinical.tsx | Experiências de paciente e profissional |
| src/course.ts, src/MoodChart.tsx e src/CarePanels.tsx | Oscilação do humor, sono, episódios, medicamentos, formulação e texto para IA |
| src/Editor.tsx e src/gas.ts | Editor de escalas, GAS e estatística descritiva |
| src/main.tsx e offline.mjs | Perfil, compartilhamento e cache estático |
| android/ e ios/ | Projetos Capacitor |
| tests/ e e2e/ | Testes de matemática, armazenamento e navegação |

Veja [como contribuir](CONTRIBUTING.md). Esta é uma versão experimental. Cobertura de testes não constitui validação clínica das escalas ou das traduções.

## English

OpenMetria is a local-first measurement and mood tracking application. [Open the web app](https://g0dswer.github.io/OpenMetria/) and select **Settings → Language → English**. No account, subscription or clinical server is required. Install the PWA from your browser for offline use. Instrument languages and permissions are listed in the [catalog](CATALOG.md).

In professional mode, create a patient alias, choose an instrument and share a link, QR code or file. On a separate device, import the link, complete the questionnaire and share the response back. Import that response on the original device to review results. No automatic delivery or live monitoring takes place.

Each patient has Summary, Mood, Medications, Scales, Formulation and AI sections. Mood charts oscillation from −5 to +5 over 3, 6 or 12 months with episodes, medication starts and sleep. The AI section only prepares text without the name and with relative dates for you to copy. The app connects to no AI service. Bands and the under 5 h sleep highlight are visual cues, not diagnostic thresholds.

Set a local password before storing sensitive information. Both modes share one vault. Use separate browser profiles for different users. Encrypt backups and exchange packets separately, share passwords out of band and keep backups before clearing storage. Unencrypted links, files and reports are readable by their recipients. Restoring a backup replaces both modes. There is no password recovery. This is not a medical device, diagnostic tool or emergency service.

For development use the commands above. Android requires JDK 21 and SDK 35. Native iOS builds require Xcode and CocoaPods. The application code is MIT licensed. Individual measures retain their respective terms.
