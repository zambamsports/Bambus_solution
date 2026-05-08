import { useMemo, useState } from 'react'
import ControlPanel from './components/ControlPanel'
import ProductViewer from './components/ProductViewer'
import { generateBambusConcept, generateConceptImage } from './ai/conceptEngine'
import {
  buildBom,
  buildSpecSheet,
  calculatePrice,
  decodeConfiguration,
  encodeConfiguration,
  sanitizeConfiguration,
  validateConfiguration,
} from './utils/configuration'

function getInitialConfiguration() {
  if (typeof window === 'undefined') return sanitizeConfiguration()

  if (window.location.search) {
    return decodeConfiguration(window.location.search)
  }

  const saved = window.localStorage.getItem('bambus:last-configuration')
  if (saved) {
    try {
      return sanitizeConfiguration(JSON.parse(saved))
    } catch {
      return sanitizeConfiguration()
    }
  }

  return sanitizeConfiguration()
}

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function App() {
  const [configuration, setConfiguration] = useState(getInitialConfiguration)
  const [exploded, setExploded] = useState(false)
  const [intentText, setIntentText] = useState('')
  const [intentStatus, setIntentStatus] = useState('')
  const [actionStatus, setActionStatus] = useState('')
  const [apiKey, setApiKey] = useState(() => window.localStorage.getItem('bambus:ai-key') || '')
  const [concept, setConcept] = useState(null)
  const [generatingConcept, setGeneratingConcept] = useState(false)

  const price = useMemo(() => calculatePrice(configuration), [configuration])
  const bom = useMemo(() => buildBom(configuration), [configuration])
  const issues = useMemo(() => validateConfiguration(configuration), [configuration])

  function commitConfiguration(nextConfiguration) {
    const safeConfiguration = sanitizeConfiguration(nextConfiguration)
    setConfiguration(safeConfiguration)
    setActionStatus('')
  }

  function handleSave() {
    window.localStorage.setItem('bambus:last-configuration', JSON.stringify(configuration))
    if (apiKey.trim()) {
      window.localStorage.setItem('bambus:ai-key', apiKey.trim())
    }
    setActionStatus('Configuration saved locally.')
  }

  async function handleShare() {
    const query = encodeConfiguration(configuration)
    const url = `${window.location.origin}${window.location.pathname}?${query}`
    window.history.replaceState(null, '', `?${query}`)

    try {
      await navigator.clipboard.writeText(url)
      setActionStatus('Share link copied.')
    } catch {
      setActionStatus(url)
    }
  }

  function handleDownloadSpec() {
    downloadJson('bambus-spec-sheet.json', buildSpecSheet(configuration))
    setActionStatus('Spec sheet downloaded.')
  }

  function handleRequestQuote() {
    const spec = buildSpecSheet(configuration)
    downloadJson('bambus-quote-request.json', {
      ...spec,
      aiConcept: concept,
      requestType: 'quote',
      nextStep: 'Connect this payload to your CRM, email workflow, or backend quote API.',
    })
    setActionStatus('Quote request package downloaded.')
  }

  async function handleApplyIntent() {
    if (!intentText.trim()) {
      setIntentStatus('Enter a short product request first.')
      return
    }

    setGeneratingConcept(true)
    setIntentStatus(apiKey.trim() ? 'AI is generating a product concept...' : 'Offline AI is generating a product concept...')

    try {
      const result = await generateBambusConcept(intentText, configuration, apiKey)
      setConfiguration(result.configuration)
      setConcept(result)
      setIntentStatus(
        result.source === 'gemini'
          ? 'AI concept generated with image prompt, 3D plan, and cost estimate.'
          : 'Offline concept generated. Add a Gemini key for richer AI recommendations.'
      )
    } catch (error) {
      setIntentStatus(error.message || 'AI concept generation failed.')
    } finally {
      setGeneratingConcept(false)
    }
  }

  function handleDownloadConceptImage() {
    const imageUrl = generateConceptImage(configuration, concept)
    const anchor = document.createElement('a')
    anchor.href = imageUrl
    anchor.download = 'bambus-ai-concept.png'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setActionStatus('Concept picture downloaded.')
  }

  return (
    <main className="app-shell">
      <ProductViewer configuration={configuration} exploded={exploded} onExplodedChange={setExploded} />
      <ControlPanel
        configuration={configuration}
        onConfigurationChange={commitConfiguration}
        price={price}
        bom={bom}
        issues={issues}
        intentText={intentText}
        onIntentTextChange={setIntentText}
        onApplyIntent={handleApplyIntent}
        intentStatus={intentStatus}
        apiKey={apiKey}
        onApiKeyChange={setApiKey}
        generatingConcept={generatingConcept}
        concept={concept}
        onDownloadConceptImage={handleDownloadConceptImage}
        onShare={handleShare}
        onSave={handleSave}
        onDownloadSpec={handleDownloadSpec}
        onRequestQuote={handleRequestQuote}
        actionStatus={actionStatus}
      />
    </main>
  )
}
