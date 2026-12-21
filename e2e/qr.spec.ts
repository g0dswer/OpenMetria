import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
const { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } = createRequire(
  import.meta.url,
)('@zxing/library')
import sharp from 'sharp'
test('custom questionnaire QR is readable and draft survives reload offline', async ({
  browser,
  baseURL,
}) => {
  const pro = await browser.newPage()
  const pt = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const external: string[] = []
  for (const page of [pro, pt])
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL!).origin)
        external.push(r.url())
    })
  await pro.goto('/')
  await pro.getByRole('button', { name: 'Profissional', exact: true }).click()
  await pro.getByRole('button', { name: 'Criar instrumento' }).click()
  await pro.getByLabel('Nome', { exact: true }).fill('Teste diário')
  await pro.getByLabel('Texto do item').fill('Quanta energia hoje?')
  await pro.getByRole('button', { name: 'Salvar', exact: true }).click()
  await pro.getByRole('button', { name: 'Pacientes', exact: true }).click()
  await pro.getByText('Novo paciente', { exact: true }).click()
  await pro.getByLabel('Nome ou pseudônimo').fill('Local')
  await pro.getByRole('button', { name: 'Salvar', exact: true }).click()
  await pro
    .getByRole('combobox', { name: 'Instrumento', exact: true })
    .selectOption({ label: 'Teste diário' })
  await pro.getByLabel('Liberar gráfico').check()
  await pro.getByRole('button', { name: 'Gerar link / QR' }).click()
  const src = await pro.getByAltText('QR Code').getAttribute('src')
  const { data, info } = await sharp(Buffer.from(src!.split(',')[1], 'base64'))
    .removeAlpha()
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const binary = new BinaryBitmap(
    new HybridBinarizer(
      new RGBLuminanceSource(new Uint8ClampedArray(data), info.width, info.height),
    ),
  )
  const result = new QRCodeReader().decode(binary)
  expect(result.getText()).toEqual(await pro.getByLabel('Link', { exact: true }).inputValue())
  await pt.goto(result.getText())
  await pt.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await pt.getByRole('button', { name: 'Importar', exact: true }).click()
  await pt
    .getByRole('button', { name: /Teste diário/ })
    .first()
    .click()
  await pt.getByRole('button', { name: '2', exact: true }).click()
  await pt.getByRole('button', { name: 'Próximo', exact: true }).click()
  await pt.getByLabel('Recado opcional ao profissional').fill('Teste local')
  await pt.getByRole('button', { name: 'Hoje', exact: true }).click()
  await pt.context().setOffline(true)
  await pt.reload()
  await pt
    .getByRole('button', { name: /Teste diário/ })
    .first()
    .click()
  await expect(pt.getByLabel('Recado opcional ao profissional')).toHaveValue('Teste local')
  await pt.getByRole('button', { name: 'Finalizar', exact: true }).click()
  await expect(pt.getByText('Período do gráfico')).toBeVisible()
  expect(external).toEqual([])
  await pt.close()
  await pro.close()
})
