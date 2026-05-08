import { defaultConfiguration, productCatalog } from '../data/configuratorCatalog'

export function getCurrentProduct(configuration) {
  return productCatalog.productFamilies[configuration.product] || productCatalog.productFamilies[defaultConfiguration.product]
}

export function cloneConfiguration(configuration) {
  return {
    ...configuration,
    addOns: { ...configuration.addOns },
  }
}

function getDefaultAddOns(product) {
  return Object.fromEntries(
    Object.values(product.addOns).map((addOn) => [addOn.id, Boolean(addOn.defaultSelected)])
  )
}

function conditionMatches(configuration, condition) {
  return Object.entries(condition).every(([key, expected]) => {
    if (key === 'addOns') {
      return Object.entries(expected).every(([addOnId, addOnExpected]) => {
        return Boolean(configuration.addOns?.[addOnId]) === Boolean(addOnExpected)
      })
    }

    return configuration[key] === expected
  })
}

export function validateConfiguration(configuration) {
  const product = getCurrentProduct(configuration)

  return product.rules
    .filter((rule) => conditionMatches(configuration, rule.when))
    .map((rule) => ({
      id: rule.id,
      message: rule.message,
    }))
}

function valueExists(product, groupKey, value) {
  return Boolean(product.options[groupKey]?.values?.[value])
}

function getFirstValueId(product, groupKey) {
  return Object.keys(product.options[groupKey]?.values || {})[0]
}

export function sanitizeConfiguration(rawConfiguration = {}) {
  const productId = productCatalog.productFamilies[rawConfiguration.product]
    ? rawConfiguration.product
    : defaultConfiguration.product
  const product = productCatalog.productFamilies[productId]
  const addOns = {
    ...getDefaultAddOns(product),
    ...(rawConfiguration.addOns || {}),
  }

  let configuration = {
    ...defaultConfiguration,
    ...rawConfiguration,
    product: productId,
    addOns,
  }

  Object.keys(product.options).forEach((groupKey) => {
    if (!valueExists(product, groupKey, configuration[groupKey])) {
      configuration[groupKey] = valueExists(product, groupKey, defaultConfiguration[groupKey])
        ? defaultConfiguration[groupKey]
        : getFirstValueId(product, groupKey)
    }
  })

  Object.keys(configuration.addOns).forEach((addOnId) => {
    if (!product.addOns[addOnId]) {
      delete configuration.addOns[addOnId]
    }
  })

  Object.values(product.addOns).forEach((addOn) => {
    if (configuration.addOns[addOn.id] && validateConfiguration(configuration).length > 0) {
      const candidate = cloneConfiguration(configuration)
      candidate.addOns[addOn.id] = false
      if (validateConfiguration(candidate).length < validateConfiguration(configuration).length) {
        configuration = candidate
      }
    }
  })

  Object.keys(product.options).forEach((groupKey) => {
    if (validateConfiguration(configuration).length === 0) return

    const validOption = Object.values(product.options[groupKey].values).find((option) => {
      const candidate = { ...configuration, [groupKey]: option.id }
      return validateConfiguration(candidate).length === 0
    })

    if (validOption) {
      configuration[groupKey] = validOption.id
    }
  })

  return configuration
}

export function getCandidateIssues(configuration, groupKey, value, isAddOn = false) {
  const candidate = cloneConfiguration(configuration)

  if (isAddOn) {
    candidate.addOns[groupKey] = value
  } else {
    candidate[groupKey] = value
  }

  return validateConfiguration(candidate)
}

export function calculatePrice(configuration) {
  const product = getCurrentProduct(configuration)
  const optionTotal = Object.keys(product.options).reduce((total, groupKey) => {
    const option = product.options[groupKey].values[configuration[groupKey]]
    return total + (option?.price || 0)
  }, product.basePrice)

  return Object.values(product.addOns).reduce((total, addOn) => {
    return total + (configuration.addOns?.[addOn.id] ? addOn.price : 0)
  }, optionTotal)
}

export function getConfigurationDimensions(configuration) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]

  return {
    width: size.dimensions.width,
    height: size.dimensions.height,
    depth: size.dimensions.depth,
  }
}

export function buildBom(configuration) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const finish = product.options.finish.values[configuration.finish]
  const items = [
    {
      part: `${size.label} ${product.corePartLabel || product.name}`,
      quantity: 1,
      model: size.model,
      material: finish.materialName,
    },
  ]

  ;['door', 'handle', 'legs'].forEach((groupKey) => {
    const option = product.options[groupKey].values[configuration[groupKey]]
    items.push({
      part: `${product.options[groupKey].label}: ${option.label}`,
      quantity: option.quantity || 1,
      model: option.model,
      material: option.material || option.materialName || finish.materialName,
    })
  })

  Object.values(product.addOns).forEach((addOn) => {
    if (configuration.addOns?.[addOn.id]) {
      items.push({
        part: addOn.label,
        quantity: 1,
        model: addOn.model,
        material: finish.materialName,
      })
    }
  })

  return items
}

export function buildSpecSheet(configuration) {
  const product = getCurrentProduct(configuration)
  const dimensions = getConfigurationDimensions(configuration)
  const finish = product.options.finish.values[configuration.finish]

  return {
    generatedAt: new Date().toISOString(),
    app: productCatalog.appName,
    product: {
      id: product.id,
      name: product.name,
      leadTime: product.leadTime,
    },
    configuration,
    summary: {
      sku: buildSku(configuration),
      dimensionsMeters: dimensions,
      dimensionsCentimeters: {
        width: Math.round(dimensions.width * 1000) / 10,
        height: Math.round(dimensions.height * 1000) / 10,
        depth: Math.round(dimensions.depth * 1000) / 10,
      },
      finish: finish.label,
      bambooMaterialSystem: product.options.door.values[configuration.door].label,
      priceEstimate: calculatePrice(configuration),
    },
    validation: validateConfiguration(configuration),
    bom: buildBom(configuration),
    assetSources: productCatalog.assetSources,
    licensingNote:
      'This demo uses procedural bamboo bottle geometry. Replace the model paths with licensed or custom bamboo GLB assets before commercial use.',
  }
}

export function buildSku(configuration) {
  const product = getCurrentProduct(configuration)
  return [
    product.skuPrefix,
    configuration.size,
    configuration.door,
    configuration.handle,
    configuration.legs,
    configuration.finish,
    Object.keys(configuration.addOns)
      .filter((addOnId) => configuration.addOns[addOnId])
      .sort()
      .join('-') || 'base',
  ]
    .join('-')
    .toUpperCase()
}

export function encodeConfiguration(configuration) {
  const activeAddOns = Object.keys(configuration.addOns)
    .filter((addOnId) => configuration.addOns[addOnId])
    .sort()

  const params = new URLSearchParams({
    p: configuration.product,
    s: configuration.size,
    d: configuration.door,
    h: configuration.handle,
    l: configuration.legs,
    f: configuration.finish,
  })

  if (activeAddOns.length > 0) {
    params.set('a', activeAddOns.join(','))
  }

  return params.toString()
}

export function decodeConfiguration(search) {
  const params = new URLSearchParams(search)
  const product = productCatalog.productFamilies[params.get('p')]
    ? productCatalog.productFamilies[params.get('p')]
    : productCatalog.productFamilies[defaultConfiguration.product]
  const addOns = getDefaultAddOns(product)

  if (params.has('a')) {
    Object.keys(addOns).forEach((addOnId) => {
      addOns[addOnId] = false
    })

    params
      .get('a')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((addOnId) => {
        if (product.addOns[addOnId]) {
          addOns[addOnId] = true
        }
      })
  }

  return sanitizeConfiguration({
    product: params.get('p') || defaultConfiguration.product,
    size: params.get('s') || defaultConfiguration.size,
    door: params.get('d') || defaultConfiguration.door,
    handle: params.get('h') || defaultConfiguration.handle,
    legs: params.get('l') || defaultConfiguration.legs,
    finish: params.get('f') || defaultConfiguration.finish,
    addOns,
  })
}

export function parseConfiguratorIntent(text, baseConfiguration) {
  const input = text.toLowerCase()
  let product = baseConfiguration.product
  if (/\b(water bottle|bottle|flask|drink bottle|thermos)\b/.test(input)) product = 'waterBottle'
  if (/\b(chair|seat|stool|lounge chair|dining chair)\b/.test(input)) product = 'chair'
  if (/\b(lamp|light|lighting|table lamp|desk lamp|floor lamp)\b/.test(input)) product = 'lamp'
  if (/\b(phone stand|tablet stand|laptop riser|device stand|stand)\b/.test(input)) product = 'phoneStand'

  const baseProduct = productCatalog.productFamilies[product]
  const addOns = {
    ...Object.fromEntries(
      Object.values(baseProduct.addOns).map((addOn) => [addOn.id, Boolean(addOn.defaultSelected)])
    ),
    ...(product === baseConfiguration.product ? baseConfiguration.addOns : {}),
  }
  const updates = { product }
  const setOption = (groupKey, value) => {
    if (baseProduct.options[groupKey]?.values?.[value]) {
      updates[groupKey] = value
    }
  }
  const enableAddOn = (addOnId) => {
    if (baseProduct.addOns[addOnId]) {
      addOns[addOnId] = true
    }
  }

  if (/\b(500|500ml|small|compact|short|phone|bedside|stool)\b/.test(input)) setOption('size', 'small')
  if (/\b(750|750ml|medium|standard|tablet|desk|dining)\b/.test(input)) setOption('size', 'medium')
  if (/\b(1l|1 l|1000|1000ml|large|big|lounge|floor|laptop)\b/.test(input)) setOption('size', 'large')

  if (/\bsleeve|outer sleeve|bamboo wrap|wrap|slat|slatted|solid block|bent bamboo|cane\b/.test(input)) setOption('door', 'sleeve')
  if (/\blaminated|pressed|premium shell|layered|veneer|board\b/.test(input)) setOption('door', 'laminated')
  if (/\bcomposite|fiber|fibre|molded|moulded|bio composite|diffuser\b/.test(input)) setOption('door', 'composite')

  if (product === 'waterBottle') {
    if (/\bsport|spout|gym|cycling\b/.test(input)) setOption('handle', 'sportCap')
    if (/\btea|filter|infuser\b/.test(input)) setOption('handle', 'filterCap')
    if (/\bscrew cap|bamboo cap|simple cap|minimal cap\b/.test(input)) setOption('handle', 'bambooCap')
  }
  if (product === 'chair') {
    if (/\bwoven|cane|webbing\b/.test(input)) setOption('handle', 'wovenSeat')
    if (/\bsolid seat|hard seat|board seat\b/.test(input)) setOption('handle', 'solidSeat')
    if (/\bcushion|soft|padded\b/.test(input)) setOption('handle', 'cushionSeat')
  }
  if (product === 'lamp') {
    if (/\bdimmable|dimmer\b/.test(input)) setOption('handle', 'dimmableLed')
    if (/\bbattery|portable|rechargeable\b/.test(input)) setOption('handle', 'batteryLed')
    if (/\bwarm led|warm light|led\b/.test(input)) setOption('handle', 'warmLed')
  }
  if (product === 'phoneStand') {
    if (/\badjustable|hinge\b/.test(input)) setOption('handle', 'adjustable')
    if (/\bfold|foldable|portable\b/.test(input)) setOption('handle', 'foldable')
    if (/\b60|fixed|simple\b/.test(input)) setOption('handle', 'angle60')
  }

  if (product === 'waterBottle') {
    if (/\bstainless|steel|insulated|metal liner\b/.test(input)) setOption('legs', 'stainless')
    if (/\bglass|transparent liner|borosilicate\b/.test(input)) setOption('legs', 'glass')
    if (/\bresin|plant resin|bio resin|plastic free\b/.test(input)) setOption('legs', 'bioResin')
  }
  if (product === 'chair') {
    if (/\bdowel|dowels\b/.test(input)) setOption('legs', 'dowel')
    if (/\blashing|rope|natural fiber|natural fibre\b/.test(input)) setOption('legs', 'lashing')
    if (/\bsteel|reinforced|pin|pins\b/.test(input)) setOption('legs', 'hiddenSteel')
  }
  if (product === 'lamp') {
    if (/\bround base|round\b/.test(input)) setOption('legs', 'roundBase')
    if (/\btripod\b/.test(input)) setOption('legs', 'tripodBase')
    if (/\bwall|mounted|wall mount\b/.test(input)) setOption('legs', 'wallMount')
  }
  if (product === 'phoneStand') {
    if (/\bflat\b/.test(input)) setOption('legs', 'flatBase')
    if (/\bweighted|heavy\b/.test(input)) setOption('legs', 'weightedBase')
    if (/\bdock|docking|charging\b/.test(input)) setOption('legs', 'dockingBase')
  }

  if (/\bblack|dark|charred|burnt|shou sugi\b/.test(input)) {
    setOption('finish', 'black')
  } else if (/\bwhite|light|lime|limewash|washed\b/.test(input)) {
    setOption('finish', 'white')
  } else if (/\bcaramel|caramelized|carbonized|carbonised|moso|warm brown\b/.test(input)) {
    setOption('finish', 'steel')
  } else if (/\bnatural|guadua|bamboo|wood|wooden|timber\b/.test(input)) {
    setOption('finish', 'oak')
  }

  if (/\bloop|strap|carry|handle\b/.test(input)) enableAddOn('carryLoop')
  if (/\btea|infuser|filter\b/.test(input)) enableAddOn('teaInfuser')
  if (/\bmeasure|measurement|marks|volume\b/.test(input)) enableAddOn('measurementMarks')
  if (/\blogo|engrave|engraving|brand|custom name\b/.test(input)) enableAddOn('engraving')
  if (/\barmrest|armrests|arms\b/.test(input)) enableAddOn('armrests')
  if (/\bcushion|padded|soft\b/.test(input)) enableAddOn('cushion')
  if (/\boutdoor|weather|sealed|waterproof\b/.test(input)) enableAddOn('outdoorCoating')
  if (/\bcable|cord\b/.test(input)) enableAddOn('cableWrap') || enableAddOn('cableSlot')
  if (/\bwireless|charging\b/.test(input)) enableAddOn('wirelessCharge')
  if (/\btouch|dimmer\b/.test(input)) enableAddOn('touchDimmer')
  if (/\bpen|tray\b/.test(input)) enableAddOn('penTray')
  if (/\bmagnet|magnetic\b/.test(input)) enableAddOn('magnet')

  const parsed = sanitizeConfiguration({
    ...(product === baseConfiguration.product ? baseConfiguration : {}),
    ...updates,
    addOns,
  })

  const changed = Object.keys(updates)
    .filter((key) => parsed[key] !== baseConfiguration[key])
    .concat(
      Object.keys(addOns).filter((addOnId) => addOns[addOnId] !== baseConfiguration.addOns?.[addOnId])
    )

  return {
    configuration: parsed,
    changed,
    issues: validateConfiguration({ ...baseConfiguration, ...updates, addOns }),
  }
}
