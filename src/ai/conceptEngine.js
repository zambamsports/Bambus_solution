import { GoogleGenerativeAI } from '@google/generative-ai'
import { productCatalog } from '../data/configuratorCatalog'
import {
  buildBom,
  buildSku,
  calculatePrice,
  getCurrentProduct,
  parseConfiguratorIntent,
  sanitizeConfiguration,
} from '../utils/configuration'

function getProductSummary(product) {
  return {
    id: product.id,
    name: product.name,
    options: Object.fromEntries(
      Object.entries(product.options).map(([groupKey, group]) => [
        groupKey,
        {
          label: group.label,
          values: Object.keys(group.values),
        },
      ])
    ),
    addOns: Object.keys(product.addOns),
  }
}

function buildImagePrompt(configuration) {
  const product = getCurrentProduct(configuration)
  const materialSystem = product.options.door.values[configuration.door]
  const finish = product.options.finish.values[configuration.finish]
  const size = product.options.size.values[configuration.size]
  const optionA = product.options.handle.values[configuration.handle]
  const optionB = product.options.legs.values[configuration.legs]
  const addOns = Object.values(product.addOns)
    .filter((addOn) => configuration.addOns?.[addOn.id])
    .map((addOn) => addOn.label)

  return [
    `Photorealistic product render of a ${product.name}.`,
    `Use ${materialSystem.materialName || materialSystem.label} with ${finish.materialName}.`,
    `Variant: ${size.label}, ${optionA.label}, ${optionB.label}.`,
    addOns.length ? `Include ${addOns.join(', ')}.` : 'Minimal base version with no extra accessories.',
    'Clean studio lighting, neutral background, visible bamboo grain, premium sustainable product design.',
  ].join(' ')
}

function buildModelPlan(configuration) {
  return buildBom(configuration).map((item) => ({
    part: item.part,
    quantity: item.quantity,
    glbTarget: item.model,
    material: item.material,
  }))
}

function buildConceptPayload(configuration, source, notes = []) {
  const product = getCurrentProduct(configuration)

  return {
    source,
    productName: product.name,
    sku: buildSku(configuration),
    priceEstimate: calculatePrice(configuration),
    configuration,
    imagePrompt: buildImagePrompt(configuration),
    modelPlan: buildModelPlan(configuration),
    notes,
  }
}

function offlineConcept(prompt, baseConfiguration) {
  const parsed = parseConfiguratorIntent(prompt, baseConfiguration)
  const product = getCurrentProduct(parsed.configuration)
  const materialSystem = product.options.door.values[parsed.configuration.door]
  const notes = [
    `Selected ${product.name} from your brief.`,
    `Material direction: ${materialSystem.label}.`,
    'This offline AI pass creates a valid configuration, image prompt, and procedural 3D preview.',
  ]

  if (/material|materials|cost|price|possible|options/i.test(prompt)) {
    notes.push('Open the Materials tab to compare all bamboo material systems and total estimated costs.')
  }

  return buildConceptPayload(parsed.configuration, 'offline-intent-engine', notes)
}

function parseJsonFromText(text) {
  const fenced = text.match(/```json\s*([\s\S]*?)```/i)
  const raw = fenced ? fenced[1] : text
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')

  if (start === -1 || end === -1 || end <= start) {
    throw new Error('AI did not return JSON.')
  }

  return JSON.parse(raw.slice(start, end + 1))
}

export async function generateBambusConcept(prompt, baseConfiguration, apiKey) {
  const key = apiKey?.trim()
  if (!key) {
    return offlineConcept(prompt, baseConfiguration)
  }

  const genAI = new GoogleGenerativeAI(key)
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
  const catalogSummary = Object.fromEntries(
    Object.values(productCatalog.productFamilies).map((product) => [product.id, getProductSummary(product)])
  )

  const result = await model.generateContent(`
You are the product AI inside Bambus Studio, a bamboo product concept configurator.
Convert the user brief into one valid product configuration.

Available catalog:
${JSON.stringify(catalogSummary, null, 2)}

Current configuration:
${JSON.stringify(baseConfiguration, null, 2)}

User brief:
${prompt}

Return only JSON with this shape:
{
  "configuration": {
    "product": "one catalog product id",
    "size": "one valid size id",
    "door": "one valid material/structure id",
    "handle": "one valid option id",
    "legs": "one valid option id",
    "finish": "one valid finish id",
    "addOns": { "valid addOn id": true }
  },
  "imagePrompt": "photorealistic image generation prompt",
  "notes": ["short reason or recommendation"]
}
`)

  const text = result.response.text()
  const parsed = parseJsonFromText(text)
  const configuration = sanitizeConfiguration(parsed.configuration)
  const payload = buildConceptPayload(configuration, 'gemini', parsed.notes || [])

  return {
    ...payload,
    imagePrompt: parsed.imagePrompt || payload.imagePrompt,
  }
}

export function generateConceptImage(configuration, concept) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const material = product.options.door.values[configuration.door]
  const finish = product.options.finish.values[configuration.finish]
  const price = calculatePrice(configuration)
  const canvas = document.createElement('canvas')
  canvas.width = 1400
  canvas.height = 900
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#f7f4ec'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  gradient.addColorStop(0, finish.swatch[0])
  gradient.addColorStop(1, finish.swatch[1])
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, 220)

  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.88
  ctx.fillRect(70, 70, canvas.width - 140, canvas.height - 140)
  ctx.globalAlpha = 1

  ctx.fillStyle = '#16201c'
  ctx.font = '700 56px Segoe UI, Arial'
  ctx.fillText(product.name, 120, 150)
  ctx.font = '500 26px Segoe UI, Arial'
  ctx.fillText(`${material.label} - ${finish.label} - ${size.label}`, 120, 198)

  ctx.fillStyle = finish.color
  ctx.strokeStyle = finish.accent
  ctx.lineWidth = 10
  const x = 820
  const y = 315

  if (configuration.product === 'waterBottle') {
    ctx.beginPath()
    ctx.roundRect(x, y, 180, 380, 70)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = finish.accent
    ctx.fillRect(x + 42, y - 62, 96, 70)
  } else if (configuration.product === 'chair') {
    ctx.fillRect(x - 60, y + 220, 280, 36)
    ctx.fillRect(x + 150, y + 70, 48, 230)
    ctx.fillRect(x - 20, y + 250, 34, 185)
    ctx.fillRect(x + 170, y + 250, 34, 185)
  } else if (configuration.product === 'lamp') {
    ctx.beginPath()
    ctx.moveTo(x - 120, y + 160)
    ctx.lineTo(x + 140, y + 160)
    ctx.lineTo(x + 95, y + 10)
    ctx.lineTo(x - 75, y + 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillRect(x - 18, y + 160, 36, 270)
    ctx.fillRect(x - 105, y + 430, 210, 28)
  } else {
    ctx.save()
    ctx.translate(x + 80, y + 150)
    ctx.rotate(-0.32)
    ctx.fillRect(-45, -140, 90, 280)
    ctx.restore()
    ctx.fillRect(x - 45, y + 300, 245, 34)
  }

  ctx.fillStyle = '#16201c'
  ctx.font = '800 42px Segoe UI, Arial'
  ctx.fillText(`Estimate: $${price}`, 120, 340)
  ctx.font = '600 24px Segoe UI, Arial'
  ctx.fillText(`SKU: ${buildSku(configuration)}`, 120, 390)
  ctx.fillText(`AI source: ${concept?.source || 'offline-intent-engine'}`, 120, 430)

  ctx.font = '500 22px Segoe UI, Arial'
  wrapText(ctx, concept?.imagePrompt || buildImagePrompt(configuration), 120, 520, 580, 32)

  return canvas.toDataURL('image/png')
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ')
  let line = ''
  let cursorY = y

  words.forEach((word) => {
    const nextLine = `${line}${word} `
    if (ctx.measureText(nextLine).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY)
      line = `${word} `
      cursorY += lineHeight
    } else {
      line = nextLine
    }
  })

  if (line) {
    ctx.fillText(line, x, cursorY)
  }
}
