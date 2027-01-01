import { test, expect } from '@playwright/test'

test('clinical assignment, private patient response and PDF report stay local', async ({
  browser,
  baseURL,
}) => {
  const clinician = await browser.newContext({ acceptDownloads: true })
  const patient = await browser.newContext({ acceptDownloads: true })
  const c = await clinician.newPage(),
    p = await patient.newPage()
  const external: string[] = []
  const monitor = (url: string) => {
    if (/^https?:/.test(url) && new URL(url).origin !== new URL(baseURL!).origin) external.push(url)
  }
  clinician.on('request', (r) => monitor(r.url()))
  patient.on('request', (r) => monitor(r.url()))
  try {
    await c.goto('/')
    await c.getByRole('button', { name: 'Profissional', exact: true }).click()
    await c.getByText('Novo paciente', { exact: true }).click()
    await c.getByLabel('Nome ou pseudônimo').fill('Paciente E2E')
    await c.getByRole('button', { name: 'Salvar', exact: true }).click()
    await c.getByRole('button', { name: 'Escalas', exact: true }).click()
    await c.getByRole('combobox', { name: 'Instrumento', exact: true }).selectOption('phq9')
    await c.getByRole('button', { name: 'Gerar link / QR' }).click()
    const link = await c.getByLabel('Link', { exact: true }).inputValue()
    expect(link).toContain('#')
    await p.goto(link)
    await p.getByRole('button', { name: 'Importar', exact: true }).click()
    await p.getByRole('button', { name: /PHQ-9/ }).first().click()
    for (let i = 0; i < 9; i++) {
      await p
        .getByRole('button', { name: i === 8 ? 'Several days' : 'Not at all', exact: true })
        .click()
      await p.getByRole('button', { name: 'Próximo', exact: true }).click()
    }
    await p.getByLabel('Recado opcional ao profissional').fill('Recado de teste')
    await p.getByRole('button', { name: 'Finalizar', exact: true }).click()
    await expect(p.getByText('Período do gráfico')).toHaveCount(0)
    await p.getByRole('button', { name: 'Compartilhar resposta concluída' }).click()
    const returned = await p.getByLabel('Link', { exact: true }).inputValue()
    await c.getByLabel('Fechar').click()
    await c.getByRole('button', { name: 'Importar retorno' }).click()
    await c.getByLabel('Pacote', { exact: true }).fill(returned)
    await c.getByRole('button', { name: 'Importar', exact: true }).click()
    await c.getByRole('button', { name: 'Resumo', exact: true }).click()
    await expect(c.getByText('Pontos de atenção')).toBeVisible()
    const downloadPromise = c.waitForEvent('download')
    await c.getByRole('button', { name: 'Exportar PDF' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('clinical-report.pdf')
    expect(await download.failure()).toBeNull()
    expect(external).toEqual([])
  } finally {
    await clinician.close()
    await patient.close()
  }
})

test('RPD and mood can be saved offline', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  try {
    await page.goto('/')
    await context.setOffline(true)
    await page.getByRole('button', { name: 'Registrar humor' }).click()
    await page.getByRole('button', { name: 'Salvar registro' }).click()
    await page.getByRole('button', { name: 'Registro de pensamentos' }).click()
    await page.getByLabel('1. Situação / gatilho').fill('Situação de teste')
    await page.getByLabel('3. Pensamentos automáticos').fill('Pensamento de teste')
    await page.getByLabel('Pensamento forte', { exact: true }).check()
    await page.getByRole('button', { name: 'Salvar registro' }).click()
    await page.getByRole('button', { name: 'Histórico', exact: true }).click()
    await expect(page.getByText('Pensamento de teste')).toBeVisible()
    await expect(page.getByText(/· Humor/)).toBeVisible()
  } finally {
    await context.close()
  }
})
