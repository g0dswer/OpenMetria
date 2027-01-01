# Catálogo e fontes

Os idiomas estão identificados no JSON. PHQ-9 e GAD-7 estão disponíveis em inglês e em português brasileiro, com identificadores separados. PCL-5 usa o formulário padrão em inglês do National Center for PTSD. MSPSS usa o formulário original em inglês fornecido pelo autor. Os registros de ansiedade, pânico e impacto emocional são personalizados, sem validação psicométrica ou pontos de corte clínicos. Valores calculados não estabelecem diagnósticos.

## Fontes e condições

- [PHQ-9 e GAD-7, formulário](https://uhs.fsu.edu/sites/g/files/upcbnu1651/files/docs/PHQ-9%20and%20GAD-7%20Form_a.pdf) e [declaração da Pfizer](https://www.pfizer.com/news/press-release/press-release-detail/pfizer_to_offer_free_public_access_to_mental_health_assessment_tools_to_improve_diagnosis_and_patient_care). Reprodução e distribuição permitidas.
- [PHQ-9 e GAD-7 em português, protocolo FUNESA](https://funesa.se.gov.br/wp-content/uploads/2025/03/protocolo-clinico-terapeutico-digital-final.pdf), anexos A e B, páginas 61 e 62. Os formulários autorizam reprodução, tradução, exibição e distribuição. Os itens pontuados seguem os anexos. A pergunta adicional de dificuldade funcional do PHQ-9 não integra o escore e não é coletada neste formulário.
- [PCL-5, VA](https://www.ptsd.va.gov/professional/assessment/adult-sr/ptsd-checklist.asp) e [orientação de correção](https://www.ptsd.va.gov/professional/assessment/documents/using-PCL5.pdf). Domínio público. Limiar de rastreio 31, ajustável conforme população e finalidade. Agrupamentos B–E são somas de itens.
- [MSPSS, site do autor](https://gzimet.wixsite.com/mspss/about-us). Uso livre com crédito a Zimet GD, Dahlem NW, Zimet SG, Farley GK. J Pers Assess. 1988;52:30–41. Total e subescalas são médias.
- [AUDIT, OMS](https://www.who.int/Publications/I/Item/Who-Msd-Msb-01.6a) e [direitos de uso](https://auditscreen.org/about/faqs). Instrumento aprovado pela OMS, reproduzido com atribuição. Preservar itens e opções. O tamanho da dose padrão deve ser explicado segundo a localidade.
- [DASS, FAQ UNSW, item 21](https://dass.psy.unsw.edu.au/DASSFAQ.htm): a universidade restringe administração em apps destinados ou abertos ao público. A escala foi removida do catálogo público. A autorização para grupos definidos com retorno exclusivo ao clínico não foi implementada neste aplicativo.
- [ASRS-18, gestão de direitos](https://license.tov.med.nyu.edu/product/asrs-v11-18-question-symptom-checklist): requer autorização. O [rastreador de seis itens](https://license.tov.med.nyu.edu/product/asrs6Qscreener) tem condições diferentes e não substitui a versão de 18 itens.
- DERS, BFI, AQ-10 e WHODAS exigem verificar condições de distribuição da versão e tradução específicas. LEC-5 requer tratamento próprio de respostas múltiplas. EMA-HAM-A não está disponível como escala validada.

## Revisão dos sete instrumentos pendentes

- [WHODAS 2.0, ASRS-18, DASS-21 e EMA-HAM-A](docs/rights-clinical.md)
- [AQ-10 adulto, DERS-36 e BFI](docs/rights-personality.md)

**Ansiedade diária (0 a 10)** é um autorregistro original de item único para acompanhamento do momento. O escore corresponde ao valor informado. Ele não é a EMA-HAM-A, não usa pontos de corte e não tem validação psicométrica. Permanece separado do registro de 0 a 100 para preservar a escala dos históricos. As duas séries podem ser exportadas no PDF de evolução.

## Acompanhamento longitudinal

O registro de oscilação (−5 a +5) é original deste aplicativo. Não é a NIMH-LCM nem outra escala publicada, e a faixa de −1 a +1 é uma convenção visual sem validação psicométrica. As referências abaixo, consultadas no PubMed, sustentam o princípio e não validam esta implementação.

- Registro prospectivo do curso do humor: Denicoff KD et al. Psychol Med. 2000;30(6):1391–7. [doi:10.1017/s0033291799002810](https://doi.org/10.1017/s0033291799002810). Valida a NIMH-LCM-p preenchida por clínicos, um instrumento diferente.
- Sono e humor: Bauer M et al. Bipolar Disord. 2006;8(2):160–7. [doi:10.1111/j.1399-5618.2006.00294.x](https://doi.org/10.1111/j.1399-5618.2006.00294.x). Estudo observacional com 59 pacientes. Correlação significativa em 41% deles. Destaca mudanças acima de 3 h em relação ao padrão da pessoa. Não define 5 h como limite. Esse valor é apenas um destaque visual.
- Formulação de caso: Macneil CA et al. BMC Med. 2012;10:111. [doi:10.1186/1741-7015-10-111](https://doi.org/10.1186/1741-7015-10-111). Artigo conceitual que descreve os cinco Ps e reconhece que a pesquisa sobre efeito nos desfechos e confiabilidade entre avaliadores ainda é limitada. O campo de hipóteses e plano foi acrescentado neste aplicativo.

## Formato

O arquivo schema.json define o formato JSON Schema. Índices são baseados em zero. Opções de escolha armazenam o índice selecionado; `values` permite pontuações distintas dos índices. `reverse` inverte pontuações em relação aos extremos. `subscales` associa nomes a índices de itens. `multiplier` se aplica ao total e às subescalas. `riskItems` compara a pontuação do item com `above` de forma estrita. Faixas `cutoffs` e `subscaleCutoffs` devem estar em ordem crescente. Não há pontuação imputada para respostas ausentes.

O [LEC-5 padrão](https://www.ptsd.va.gov/professional/assessment/te-measures/life_events_checklist.asp) é de domínio público. Permite múltiplas respostas por evento. Não produz escore total ou composto. O valor técnico zero retornado pelo motor não representa um resultado clínico.
