# Contribuições

Use Node 22.16+ e npm. Abra uma branch, rode `npm ci`, faça a alteração e inclua testes. Antes de abrir a PR, rode `npm test`, `npm run build` e `npx playwright test`. Use somente dados sintéticos em testes, capturas e relatos.

## Nova escala

1. Crie `instruments/<id>.json` conforme [schema.json](instruments/schema.json). Mantenha o ID estável e incremente a versão. Informe idioma, referência científica, edição, instruções, licença, autoria da tradução e URL que autoriza reprodução e distribuição eletrônica pública. Registre a fonte em [CATALOG.md](CATALOG.md).
2. Não inclua instrumentos comerciais ou protegidos sem licença explícita de distribuição aberta. A permissão para imprimir ou aplicar individualmente não basta para republicação no GitHub. A licença MIT do código não altera os direitos sobre os instrumentos.
3. Os índices de itens e opções começam em zero. O cliente grava o índice da opção, e o motor aplica os valores de correção. Declare inversões, fatores, agregação, faixas em ordem crescente e sentinelas apenas quando documentados. Confira o impacto da direção das faixas no alerta de regressão.
4. Adicione vetores com resultados calculados independentemente, incluindo extremos, cada limite e os dois lados do limiar de risco. Execute `npm test -- --coverage`. Registre a revisão do conteúdo e da pontuação na PR.

## English

Submit one versioned JSON file per instrument, with language, source, explicit public digital redistribution rights and independently calculated scoring fixtures. Use zero-based indexes. Do not contribute restricted scales, real patient data, analytics or network services. Run the commands above before opening a pull request.
