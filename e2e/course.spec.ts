import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
}
async function patient(page: Page) {
  await page.goto('/')
  await button(page, 'Profissional').click()
  await page.getByText('Novo paciente', { exact: true }).click()
  await page.getByLabel('Nome ou pseudônimo').fill('Pessoa Sintética')
  await button(page, 'Salvar').click()
}
const save = (page: Page) =>
  page.locator('.care-form').getByRole('button', { name: 'Salvar', exact: true }).click()
async function mood(page: Page, offset: number, value: string, sleep: string) {
  await button(page, 'Registrar humor').click()
  await page.getByLabel('Data e hora').fill(day(offset) + 'T00:00')
  await page.getByLabel('Humor, de −5 a +5').selectOption(value)
  await page.getByLabel('Horas de sono', { exact: true }).fill(sleep)
  await save(page)
}

test('clinical course: mood, sleep, episode, medication, formulation and AI text persist locally', async ({
  page,
  baseURL,
  context,
}) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL!).origin)
      external.push(r.url())
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await patient(page)
  await button(page, 'Medicamentos').click()
  await button(page, 'Adicionar medicamento').click()
  await page.getByLabel('Nome do medicamento').fill('Quetiapina')
  await page.getByLabel('Dose e posologia').fill('50 mg')
  await page.getByLabel('Início', { exact: true }).fill(day(-20))
  await save(page)

  await button(page, 'Humor').click()
  await mood(page, -150, '-3', '8')
  await mood(page, -10, '3', '4')
  await mood(page, 0, '0.5', '7')
  await button(page, 'Registrar episódio').click()
  await page.getByLabel('Tipo de episódio').selectOption('hypomanic')
  await page.getByLabel('Início', { exact: true }).fill(day(-15))
  await save(page)

  const dots = page.locator('circle[data-band]')
  await expect(dots).toHaveCount(3)
  expect(await dots.evaluateAll((l) => l.map((d) => d.getAttribute('data-band')))).toEqual([
    'low',
    'high',
    'even',
  ])
  await expect(page.locator('.course-label', { hasText: 'Hipomaníaco' })).toBeVisible()
  await expect(page.locator('.course-label', { hasText: 'Quetiapina' })).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle')).toHaveCount(3)
  await button(page, '3 meses').click()
  await expect(dots).toHaveCount(2)
  await button(page, '12 meses').click()
  await expect(dots).toHaveCount(3)
  await expect(page.getByText(/^Humor, \d\d\/\d\d: \+0,5, sono 7 h$/)).toBeVisible()

  // Edit, then delete, a clinician record.
  await page.getByText(/Registros de humor e sono \(3\)/).click()
  await page
    .getByRole('button', { name: /^Editar humor/ })
    .first()
    .click()
  await page.getByLabel('Humor, de −5 a +5').selectOption('-2')
  await save(page)
  await expect(page.getByText(/−2, sono 7 h$/).first()).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page
    .getByRole('button', { name: /^Excluir humor/ })
    .first()
    .click()
  await expect(dots).toHaveCount(2)

  await button(page, 'Formulação').click()
  await page.getByLabel('Fatores protetores').fill('Rede de apoio presente')
  await button(page, 'IA').click()
  const brief = page.getByLabel('Texto preparado')
  await expect(brief).toHaveValue(/Quetiapina 50 mg: dia -20 até o momento/)
  await expect(brief).toHaveValue(/Hipomaníaco: dia -15/)
  await expect(brief).not.toHaveValue(/Pessoa Sintética|Rede de apoio/)
  await page.getByLabel(/Incluir formulação/).check()
  await expect(brief).toHaveValue(/Rede de apoio presente/)
  await button(page, 'Copiar texto').click()
  await expect(button(page, 'Copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await brief.inputValue())

  await button(page, 'Resumo').click()
  const download = page.waitForEvent('download')
  await button(page, 'Exportar PDF').click()
  const pdf = (await import('node:fs'))
    .readFileSync(await (await download).path())
    .toString('latin1')
  expect(pdf).toContain('Quetiapina 50 mg')
  expect(pdf).toContain('Hipoman')
  expect(pdf).not.toContain('undefined')
  expect(pdf).not.toContain('Rede de apoio')

  await page.reload()
  await page.getByRole('button', { name: /Pessoa Sintética/ }).click()
  await button(page, 'Humor').click()
  await expect(dots).toHaveCount(2)
  await button(page, 'Formulação').click()
  await expect(page.getByLabel('Fatores protetores')).toHaveValue('Rede de apoio presente')
  await button(page, 'Medicamentos').click()
  await button(page, 'Encerrar hoje Quetiapina').click()
  await expect(button(page, 'Encerrar hoje Quetiapina')).toHaveCount(0)
  expect(external).toEqual([])
})

test('patient oscillation and sleep reach the clinician chart', async ({ browser }) => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const c = await browser.newPage()
  await p.goto('/')
  await button(p, 'Registrar humor').click()
  await p.getByLabel(/Oscilação do humor, de/).selectOption('-3.5')
  await p.getByLabel(/Horas de sono/).fill('4.5')
  await button(p, 'Salvar registro').click()
  await button(p, 'Histórico').click()
  await expect(p.locator('circle[data-band="low"]')).toHaveCount(1)
  await expect(p.getByText(/−3,5, sono 4,5 h/)).toBeVisible()
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
  await button(p, 'JSON').click()
  const link = await p.getByLabel('Link', { exact: true }).inputValue()
  await patient(c)
  await button(c, 'Importar retorno').click()
  await c.getByLabel('Pacote', { exact: true }).fill(link)
  await c.getByRole('dialog').getByRole('combobox').selectOption({ label: 'Pessoa Sintética' })
  await button(c, 'Importar').click()
  await button(c, 'Humor').click()
  await expect(c.locator('circle[data-band="low"]')).toHaveCount(1)
  await c.getByText(/Registros de humor e sono \(1\)/).click()
  await expect(c.getByText('Autorrelato')).toBeVisible()
  await expect(c.getByRole('button', { name: /^Editar humor/ })).toHaveCount(0)
  await p.close()
  await c.close()
})
