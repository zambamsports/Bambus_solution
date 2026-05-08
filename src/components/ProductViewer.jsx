import { Suspense, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Bounds, ContactShadows, Grid, OrbitControls } from '@react-three/drei'
import BambooBottleModel from './BambooBottleModel'
import { buildSku, getConfigurationDimensions, getCurrentProduct } from '../utils/configuration'

function Icon({ name }) {
  const paths = {
    reset: 'M12 5a7 7 0 1 1-6.3 4H3l3.4-3.4L9.8 9H7.1A5 5 0 1 0 12 7V5z',
    split: 'M4 5h6v6H4V5zm10 0h6v6h-6V5zM4 13h6v6H4v-6zm10 0h6v6h-6v-6z',
    rotate: 'M12 4a8 8 0 0 1 7.8 6.1h-2.1A6 6 0 1 0 12 18v-3l4 4-4 4v-3a8 8 0 0 1 0-16z',
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d={paths[name]} />
    </svg>
  )
}

function ViewerFallback() {
  return (
    <mesh position={[0, 0.12, 0]}>
      <cylinderGeometry args={[0.04, 0.04, 0.22, 24]} />
      <meshStandardMaterial color="#2db39e" transparent opacity={0.24} wireframe />
    </mesh>
  )
}

function formatDimension(value, product) {
  if (product.dimensionUnit === 'cm') {
    return `${Math.round(value * 1000) / 10}cm`
  }

  return `${value.toFixed(2)}m`
}

export default function ProductViewer({ configuration, exploded, onExplodedChange }) {
  const [viewerKey, setViewerKey] = useState(0)
  const [autoRotate, setAutoRotate] = useState(false)
  const [selectedPart, setSelectedPart] = useState(null)
  const product = getCurrentProduct(configuration)
  const dimensions = useMemo(() => getConfigurationDimensions(configuration), [configuration])
  const sku = useMemo(() => buildSku(configuration), [configuration])
  const selectedPartId = selectedPart?.id || null
  const modelSize = Math.max(dimensions.width, dimensions.height, dimensions.depth)
  const cameraDistance = Math.max(0.45, modelSize * 2.65)
  const floorScale = Math.max(0.7, modelSize * 2.8)

  return (
    <section className="viewer-shell" aria-label="3D product viewer">
      <Canvas
        key={viewerKey}
        shadows
        camera={{ position: [cameraDistance, cameraDistance * 0.68, cameraDistance], fov: 34 }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        dpr={[1, 1.8]}
      >
        <color attach="background" args={['#eef3ee']} />
        <fog attach="fog" args={['#eef3ee', 7, 13]} />
        <hemisphereLight args={['#effcff', '#8a7962', 1.7]} />
        <directionalLight
          position={[cameraDistance * 2, cameraDistance * 3, cameraDistance * 1.6]}
          intensity={2.1}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <pointLight position={[-cameraDistance, cameraDistance * 0.9, cameraDistance]} intensity={0.75} color="#9fe8d8" />
        <Suspense fallback={<ViewerFallback />}>
          <Bounds key={`${sku}-${exploded}`} fit clip observe margin={1.18}>
            <BambooBottleModel
              configuration={configuration}
              selectedPart={selectedPartId}
              onSelectPart={setSelectedPart}
              exploded={exploded}
            />
          </Bounds>
        </Suspense>
        <ContactShadows position={[0, 0.001, 0]} opacity={0.42} scale={floorScale} blur={2.4} far={floorScale} />
        <Grid
          position={[0, 0, 0]}
          args={[floorScale * 4, floorScale * 4]}
          cellSize={Math.max(0.05, modelSize / 8)}
          cellThickness={0.35}
          cellColor="#c3cdc5"
          sectionSize={Math.max(0.25, modelSize / 2)}
          sectionThickness={0.8}
          sectionColor="#8da094"
          fadeDistance={10}
          fadeStrength={1}
        />
        <OrbitControls
          makeDefault
          autoRotate={autoRotate}
          autoRotateSpeed={0.7}
          enableDamping
          dampingFactor={0.08}
          minDistance={Math.max(0.12, modelSize * 0.45)}
          maxDistance={Math.max(1.2, modelSize * 4.2)}
          minPolarAngle={0.1}
          maxPolarAngle={Math.PI / 2 - 0.04}
          target={[0, dimensions.height / 2, 0]}
        />
      </Canvas>

      <div className="viewer-toolbar" aria-label="Viewer controls">
        <button className="icon-button" type="button" title="Reset view" aria-label="Reset view" onClick={() => setViewerKey((key) => key + 1)}>
          <Icon name="reset" />
        </button>
        <button
          className={`icon-button ${exploded ? 'is-active' : ''}`}
          type="button"
          title="Exploded view"
          aria-label="Exploded view"
          onClick={() => onExplodedChange(!exploded)}
        >
          <Icon name="split" />
        </button>
        <button
          className={`icon-button ${autoRotate ? 'is-active' : ''}`}
          type="button"
          title="Auto rotate"
          aria-label="Auto rotate"
          onClick={() => setAutoRotate((value) => !value)}
        >
          <Icon name="rotate" />
        </button>
      </div>

      <div className="viewer-badge">
        <span>{product.name}</span>
        <strong>{sku}</strong>
      </div>

      <div className="viewer-stats" aria-label="Current dimensions">
        <span>{formatDimension(dimensions.width, product)} W</span>
        <span>{formatDimension(dimensions.height, product)} H</span>
        <span>{formatDimension(dimensions.depth, product)} D</span>
      </div>

      {selectedPart && (
        <div className="part-card">
          <span>{selectedPart.label}</span>
          <code>{selectedPart.model}</code>
        </div>
      )}
    </section>
  )
}
