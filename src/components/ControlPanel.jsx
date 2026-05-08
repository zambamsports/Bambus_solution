import { useState } from 'react'
import { productCatalog } from '../data/configuratorCatalog'
import {
  buildSku,
  calculatePrice,
  getCandidateIssues,
  getConfigurationDimensions,
  getCurrentProduct,
  sanitizeConfiguration,
} from '../utils/configuration'

function Icon({ name }) {
  const paths = {
    share: 'M18 16.1c-.8 0-1.5.3-2 .9L8.9 12.9c.1-.3.1-.6.1-.9s0-.6-.1-.9L16 7c.5.5 1.2.9 2 .9 1.7 0 3-1.3 3-2.9S19.7 2 18 2s-3 1.3-3 3c0 .3.1.6.1.9L8 10C7.5 9.4 6.8 9.1 6 9.1c-1.7 0-3 1.3-3 2.9s1.3 2.9 3 2.9c.8 0 1.5-.3 2-.9l7.1 4.2c0 .2-.1.5-.1.8 0 1.6 1.3 2.9 3 2.9s3-1.3 3-2.9-1.3-2.9-3-2.9z',
    save: 'M5 3h12l2 2v16H5V3zm2 2v5h9V5H7zm0 8v6h10v-6H7z',
    download: 'M11 3h2v9l3.2-3.2 1.4 1.4L12 15.8l-5.6-5.6 1.4-1.4L11 12V3zM5 19h14v2H5v-2z',
    quote: 'M4 4h16v14H7.6L4 21.2V4zm3 4v2h10V8H7zm0 4v2h7v-2H7z',
    apply: 'M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z',
    image: 'M4 5h16v14H4V5zm2 2v8.5l3.5-3.5 2.7 2.7 3.8-4.7 2 2.5V7H6zm3 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d={paths[name]} />
    </svg>
  )
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
}

function OptionGroup({ label, groupKey, values, configuration, onChange }) {
  return (
    <section className="option-group">
      <div className="option-label">{label}</div>
      <div className="segmented-grid">
        {Object.values(values).map((option) => {
          const issues = getCandidateIssues(configuration, groupKey, option.id)
          const disabled = issues.length > 0 && configuration[groupKey] !== option.id
          const selected = configuration[groupKey] === option.id

          return (
            <button
              key={option.id}
              type="button"
              className={`segment-button ${selected ? 'is-selected' : ''}`}
              disabled={disabled}
              title={disabled ? issues[0].message : option.label}
              onClick={() => {
                onChange(sanitizeConfiguration({ ...configuration, [groupKey]: option.id }))
              }}
            >
              <span>{option.label}</span>
              {option.price > 0 && <small>+{formatCurrency(option.price)}</small>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function FinishPicker({ label, values, configuration, onChange }) {
  return (
    <section className="option-group">
      <div className="option-label">{label}</div>
      <div className="finish-grid">
        {Object.values(values).map((finish) => {
          const issues = getCandidateIssues(configuration, 'finish', finish.id)
          const disabled = issues.length > 0 && configuration.finish !== finish.id
          const selected = configuration.finish === finish.id

          return (
            <button
              key={finish.id}
              type="button"
              className={`finish-button ${selected ? 'is-selected' : ''}`}
              disabled={disabled}
              title={disabled ? issues[0].message : finish.materialName}
              onClick={() => {
                onChange(sanitizeConfiguration({ ...configuration, finish: finish.id }))
              }}
            >
              <span
                className="finish-swatch"
                style={{
                  background: `linear-gradient(135deg, ${finish.swatch[0]}, ${finish.swatch[1]})`,
                }}
              />
              <span>{finish.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function AddOnList({ addOns, configuration, onChange }) {
  return (
    <section className="option-group">
      <div className="option-label">Add-ons</div>
      <div className="addon-list">
        {Object.values(addOns).map((addOn) => {
          const nextValue = !configuration.addOns[addOn.id]
          const issues = getCandidateIssues(configuration, addOn.id, nextValue, true)
          const disabled = nextValue && issues.length > 0

          return (
            <label key={addOn.id} className={`addon-row ${disabled ? 'is-disabled' : ''}`} title={disabled ? issues[0].message : addOn.label}>
              <input
                type="checkbox"
                checked={Boolean(configuration.addOns[addOn.id])}
                disabled={disabled}
                onChange={(event) => {
                  onChange(
                    sanitizeConfiguration({
                      ...configuration,
                      addOns: {
                        ...configuration.addOns,
                        [addOn.id]: event.target.checked,
                      },
                    })
                  )
                }}
              />
              <span className="addon-toggle" />
              <span className="addon-name">{addOn.label}</span>
              <span className="addon-price">+{formatCurrency(addOn.price)}</span>
            </label>
          )
        })}
      </div>
    </section>
  )
}

function IntentBox({ value, onValueChange, onApply, status, apiKey, onApiKeyChange, generating }) {
  return (
    <section className="intent-box">
      <div className="option-label">Product brief</div>
      <div className="intent-row">
        <input
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder="I need to use bambus to make a water bottle and see materials and cost"
        />
        <button type="button" className="icon-button filled" title="Generate AI concept" aria-label="Generate AI concept" onClick={onApply} disabled={generating}>
          {generating ? <span className="mini-spinner" /> : <Icon name="apply" />}
        </button>
      </div>
      <input
        className="ai-key-input"
        type="password"
        value={apiKey}
        onChange={(event) => onApiKeyChange(event.target.value)}
        placeholder="Optional Gemini API key for richer AI concept generation"
      />
      {status && <p className="status-line">{status}</p>}
    </section>
  )
}

function ConceptOutput({ concept, onDownloadConceptImage }) {
  if (!concept) {
    return (
      <div className="empty-state">
        Type a product idea like “make a bamboo table lamp with a woven shade” and generate a concept.
      </div>
    )
  }

  return (
    <div className="concept-stack">
      <div className="summary-card">
        <span>AI concept estimate</span>
        <strong>{formatCurrency(concept.priceEstimate)}</strong>
      </div>
      <div className="concept-actions">
        <button type="button" className="command-button primary" onClick={onDownloadConceptImage}>
          <Icon name="image" />
          <span>Picture</span>
        </button>
      </div>
      <section className="concept-block">
        <div className="option-label">Image generation prompt</div>
        <p>{concept.imagePrompt}</p>
      </section>
      <section className="concept-block">
        <div className="option-label">AI 3D model plan</div>
        {concept.modelPlan.map((item) => (
          <div key={`${item.part}-${item.glbTarget}`} className="bom-row">
            <span>{item.part}</span>
            <small>{item.quantity}x</small>
          </div>
        ))}
      </section>
      {concept.notes?.length > 0 && (
        <section className="concept-block">
          <div className="option-label">AI notes</div>
          {concept.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </section>
      )}
    </div>
  )
}

function MaterialComparison({ product, configuration, onChange }) {
  return (
    <section className="option-group">
      <div className="option-label">Bamboo material options</div>
      <div className="material-list">
        {Object.values(product.options.door.values).map((material) => {
          const candidate = sanitizeConfiguration({ ...configuration, door: material.id })
          const selected = configuration.door === material.id
          const issues = getCandidateIssues(configuration, 'door', material.id)
          const disabled = issues.length > 0 && !selected

          return (
            <button
              key={material.id}
              type="button"
              className={`material-card ${selected ? 'is-selected' : ''}`}
              disabled={disabled}
              title={disabled ? issues[0].message : material.description}
              onClick={() => onChange(candidate)}
            >
              <span>{material.label}</span>
              <strong>{formatCurrency(calculatePrice(candidate))}</strong>
              <small>{material.description}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function SummaryList({ configuration, price, bom }) {
  const product = getCurrentProduct(configuration)
  const dimensions = getConfigurationDimensions(configuration)
  const finish = product.options.finish.values[configuration.finish]
  const bambooSystem = product.options.door.values[configuration.door]
  const liner = product.options.legs.values[configuration.legs]

  return (
    <div className="review-stack">
      <div className="summary-card">
        <span>Estimate</span>
        <strong>{formatCurrency(price)}</strong>
      </div>
      <div className="summary-grid">
        <div>
          <span>SKU</span>
          <strong>{buildSku(configuration)}</strong>
        </div>
        <div>
          <span>Lead time</span>
          <strong>{product.leadTime}</strong>
        </div>
        <div>
          <span>Dimensions</span>
          <strong>
            {(dimensions.width * 100).toFixed(1)} x {(dimensions.height * 100).toFixed(1)} x {(dimensions.depth * 100).toFixed(1)}cm
          </strong>
        </div>
        <div>
          <span>{product.options.door.label}</span>
          <strong>{bambooSystem.label}</strong>
        </div>
        <div>
          <span>{product.options.legs.label}</span>
          <strong>{liner.label}</strong>
        </div>
        <div>
          <span>Finish</span>
          <strong>{finish.materialName}</strong>
        </div>
      </div>
      <section className="bom-list">
        <div className="option-label">BOM preview</div>
        {bom.map((item) => (
          <div key={`${item.part}-${item.model}`} className="bom-row">
            <span>{item.part}</span>
            <small>{item.quantity}x</small>
          </div>
        ))}
      </section>
    </div>
  )
}

function AssetNotes() {
  return (
    <div className="asset-stack">
      <div className="license-warning">
        Use CC0 or custom bamboo bottle models before shipping customer-facing demos.
      </div>
      {productCatalog.assetSources.map((source) => (
        <a key={source.name} className="asset-row" href={source.url} target="_blank" rel="noreferrer">
          <span>{source.name}</span>
          <small>{source.license}</small>
        </a>
      ))}
    </div>
  )
}

export default function ControlPanel({
  configuration,
  onConfigurationChange,
  price,
  bom,
  issues,
  intentText,
  onIntentTextChange,
  onApplyIntent,
  intentStatus,
  apiKey,
  onApiKeyChange,
  generatingConcept,
  concept,
  onDownloadConceptImage,
  onShare,
  onSave,
  onDownloadSpec,
  onRequestQuote,
  actionStatus,
}) {
  const [tab, setTab] = useState('configure')
  const product = getCurrentProduct(configuration)

  return (
    <aside className="control-panel">
      <header className="panel-header">
        <div>
          <p className="eyebrow">{productCatalog.appName}</p>
          <h1>{product.name}</h1>
          <p className="panel-tagline">{productCatalog.tagline}</p>
        </div>
        <select
          value={configuration.product}
          onChange={(event) => onConfigurationChange(sanitizeConfiguration({ ...configuration, product: event.target.value }))}
          aria-label="Product family"
        >
          {Object.values(productCatalog.productFamilies).map((family) => (
            <option key={family.id} value={family.id}>
              {family.name}
            </option>
          ))}
        </select>
      </header>

      <div className="command-bar">
        <button type="button" className="command-button" title="Save configuration" aria-label="Save configuration" onClick={onSave}>
          <Icon name="save" />
          <span>Save</span>
        </button>
        <button type="button" className="command-button" title="Share link" aria-label="Share link" onClick={onShare}>
          <Icon name="share" />
          <span>Share</span>
        </button>
        <button type="button" className="command-button" title="Download spec" aria-label="Download spec" onClick={onDownloadSpec}>
          <Icon name="download" />
          <span>Spec</span>
        </button>
        <button type="button" className="command-button primary" title="Request quote" aria-label="Request quote" onClick={onRequestQuote}>
          <Icon name="quote" />
          <span>Quote</span>
        </button>
      </div>

      {actionStatus && <div className="action-status">{actionStatus}</div>}

      <nav className="panel-tabs" aria-label="Configurator views">
        {[
          ['configure', 'Configure'],
          ['ai', 'AI'],
          ['materials', 'Materials'],
          ['review', 'Review'],
          ['assets', 'Assets'],
        ].map(([key, label]) => (
          <button key={key} type="button" className={tab === key ? 'is-selected' : ''} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>

      {issues.length > 0 && (
        <div className="issue-box">
          {issues.map((issue) => (
            <p key={issue.id}>{issue.message}</p>
          ))}
        </div>
      )}

      {tab === 'configure' && (
        <div className="panel-section">
          <OptionGroup label={product.options.size.label} groupKey="size" values={product.options.size.values} configuration={configuration} onChange={onConfigurationChange} />
          <OptionGroup label={product.options.door.label} groupKey="door" values={product.options.door.values} configuration={configuration} onChange={onConfigurationChange} />
          <OptionGroup label={product.options.handle.label} groupKey="handle" values={product.options.handle.values} configuration={configuration} onChange={onConfigurationChange} />
          <OptionGroup label={product.options.legs.label} groupKey="legs" values={product.options.legs.values} configuration={configuration} onChange={onConfigurationChange} />
          <FinishPicker label={product.options.finish.label} values={product.options.finish.values} configuration={configuration} onChange={onConfigurationChange} />
          <AddOnList addOns={product.addOns} configuration={configuration} onChange={onConfigurationChange} />
        </div>
      )}

      {tab === 'ai' && (
        <div className="panel-section">
          <IntentBox
            value={intentText}
            onValueChange={onIntentTextChange}
            onApply={onApplyIntent}
            status={intentStatus}
            apiKey={apiKey}
            onApiKeyChange={onApiKeyChange}
            generating={generatingConcept}
          />
          <ConceptOutput concept={concept} onDownloadConceptImage={onDownloadConceptImage} />
        </div>
      )}

      {tab === 'materials' && <MaterialComparison product={product} configuration={configuration} onChange={onConfigurationChange} />}

      {tab === 'review' && <SummaryList configuration={configuration} price={price} bom={bom} />}

      {tab === 'assets' && <AssetNotes />}
    </aside>
  )
}
