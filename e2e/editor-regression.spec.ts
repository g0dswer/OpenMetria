import { test, expect } from '@playwright/test'

test('duplicate saves give one result and clearing text blocks completion', async ({
  page,
  browser,
}) => {
  const pt = await browser.newPage()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('/')
  await click('Profissional')
  await click('Criar instrumento')
  await page.getByLabel('Nome', { exact: true }).fill('QA Texto')
  await page.getByLabel('Texto do item').fill('Como foi o dia?')
  await page.locator('.instrument-editor fieldset select').first().selectOption('text')
  await click('Salvar')
  await expect(page.getByText('Instrumento salvo.', { exact: true })).toHaveCount(1)
  await click('Salvar')
  await expect(page.getByText('Identificador já existente.')).toBeVisible()
  await expect(page.getByText('Instrumento salvo.')).toHaveCount(0)
  await click('Pacientes')
  await page.getByText('Novo paciente', { exact: true }).click()
  await page.getByLabel('Nome ou pseudônimo').fill('Paciente QA')
  await click('Salvar')
  await page
    .getByRole('combobox', { name: 'Instrumento', exact: true })
    .selectOption({ label: 'QA Texto' })
  await click('Gerar link / QR')
  await pt.goto(await page.getByLabel('Link', { exact: true }).inputValue())
  await pt.getByRole('button', { name: 'Importar', exact: true }).click()
  await pt
    .getByRole('button', { name: /QA Texto/ })
    .first()
    .click()
  const answer = pt.locator('article textarea').first()
  const next = pt.getByRole('button', { name: 'Próximo', exact: true })
  await expect(next).toBeDisabled()
  await answer.fill('A')
  await expect(next).toBeEnabled()
  for (const blank of ['', '    ']) {
    await answer.fill(blank)
    await expect(next).toBeDisabled()
  }
  await answer.fill('Resposta fictícia')
  await next.click()
  await expect(pt.getByRole('button', { name: 'Finalizar', exact: true })).toBeVisible()
  await pt.close()
})
