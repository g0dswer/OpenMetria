import { test, expect } from '@playwright/test'

test('offline reload requires the vault password and restores a local diary', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.getByRole('button', { name: 'Registrar humor' }).click()
  await page.getByLabel('Nota opcional').fill('Registro local offline')
  await page.getByRole('button', { name: 'Salvar registro' }).click()
  await page.getByRole('button', { name: 'Perfil', exact: true }).click()
  await page.getByLabel('Senha', { exact: true }).fill('temporary-test-only')
  await page.getByRole('button', { name: 'Definir senha local' }).click()
  await expect(page.getByText(/Proteção ativa/)).toBeVisible()
  await page.getByLabel('Fechar').click()
  await context.setOffline(true)
  await page.getByLabel('Bloquear').click()
  await page.getByLabel('Senha', { exact: true }).fill('wrong-password')
  await page.getByRole('button', { name: /Desbloquear/ }).click()
  await expect(page.getByText(/Confira a senha/)).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill('temporary-test-only')
  await page.getByRole('button', { name: /Desbloquear/ }).click()
  await page.getByRole('button', { name: 'Histórico', exact: true }).click()
  await expect(page.getByText('Registro local offline')).toBeVisible()
})
