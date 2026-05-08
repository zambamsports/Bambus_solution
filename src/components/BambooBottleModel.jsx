import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { getCurrentProduct } from '../utils/configuration'

function createBambooTexture(finish, materialSystem) {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = finish.color
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const grainCount = materialSystem === 'composite' ? 160 : 46
  for (let i = 0; i < grainCount; i += 1) {
    if (materialSystem === 'composite') {
      const x = Math.random() * canvas.width
      const y = Math.random() * canvas.height
      ctx.fillStyle = i % 2 ? 'rgba(255, 245, 208, 0.24)' : 'rgba(58, 38, 20, 0.2)'
      ctx.beginPath()
      ctx.arc(x, y, Math.random() * 1.8 + 0.6, 0, Math.PI * 2)
      ctx.fill()
    } else {
      const y = i * 7 + Math.sin(i * 1.2) * 3
      ctx.strokeStyle = i % 4 === 0 ? finish.accent : 'rgba(255, 241, 202, 0.22)'
      ctx.lineWidth = i % 5 === 0 ? 2 : 1
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(80, y + 11, 210, y - 13, 320, y + 6)
      ctx.stroke()
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(materialSystem === 'sleeve' ? 2.5 : 1.3, materialSystem === 'composite' ? 2 : 1.7)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function BottleMaterial({ finish, materialSystem, kind = 'bamboo', selected = false }) {
  const bambooTexture = useMemo(
    () => createBambooTexture(finish, materialSystem),
    [finish, materialSystem]
  )

  if (kind === 'liner-metal') {
    return <meshStandardMaterial color="#b8c0bd" roughness={0.24} metalness={0.82} />
  }

  if (kind === 'liner-glass') {
    return (
      <meshPhysicalMaterial
        color="#cfe9ec"
        roughness={0.04}
        metalness={0}
        transparent
        opacity={0.35}
        transmission={0.42}
        thickness={0.04}
      />
    )
  }

  if (kind === 'liner-resin') {
    return <meshStandardMaterial color="#ebe2c8" roughness={0.45} metalness={0} />
  }

  if (kind === 'seal') {
    return <meshStandardMaterial color="#1d2320" roughness={0.62} metalness={0.02} />
  }

  if (kind === 'mark') {
    return <meshStandardMaterial color="#2d2118" roughness={0.7} metalness={0} />
  }

  return (
    <meshStandardMaterial
      color={kind === 'accent' ? finish.accent : finish.color}
      map={bambooTexture}
      roughness={materialSystem === 'composite' ? 0.68 : finish.roughness}
      metalness={0}
      emissive={selected ? '#2dd6b0' : '#000000'}
      emissiveIntensity={selected ? 0.12 : 0}
    />
  )
}

function SelectableMesh({
  part,
  selectedPart,
  onSelectPart,
  children,
  position,
  rotation,
  castShadow = true,
  receiveShadow = true,
}) {
  const isSelected = selectedPart === part.id

  return (
    <mesh
      position={position}
      rotation={rotation}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      onClick={(event) => {
        event.stopPropagation()
        onSelectPart(part)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default'
      }}
    >
      {children(isSelected)}
    </mesh>
  )
}

function OuterBottle({ configuration, dimensions, product, finish, selectedPart, onSelectPart, exploded }) {
  const materialSystem = configuration.door
  const system = product.options.door.values[materialSystem]
  const radius = dimensions.width / 2
  const bodyHeight = dimensions.height * 0.78
  const bodyY = bodyHeight / 2
  const sleeveSpread = exploded ? 0.022 : 0
  const slatCount = materialSystem === 'sleeve' ? 16 : 0

  return (
    <group>
      <SelectableMesh
        part={{ id: 'outer-body', label: system.label, model: system.model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, bodyY, 0]}
      >
        {(isSelected) => (
          <>
            <cylinderGeometry args={[radius + sleeveSpread, radius + sleeveSpread, bodyHeight, 64, 1, false]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      {materialSystem !== 'composite' && (
        <>
          {[0.19, 0.5, 0.81].map((ratio, index) => (
            <SelectableMesh
              key={ratio}
              part={{ id: `bamboo-node-${index}`, label: `Bamboo node band ${index + 1}`, model: system.model }}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
              position={[0, bodyHeight * ratio, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              {(isSelected) => (
                <>
                  <torusGeometry args={[radius + sleeveSpread + 0.0015, 0.0022, 8, 64]} />
                  <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
                </>
              )}
            </SelectableMesh>
          ))}
        </>
      )}

      {slatCount > 0 &&
        Array.from({ length: slatCount }, (_, index) => {
          const angle = (index / slatCount) * Math.PI * 2
          const x = Math.cos(angle) * (radius + 0.003)
          const z = Math.sin(angle) * (radius + 0.003)
          return (
            <SelectableMesh
              key={angle}
              part={{ id: `bamboo-slat-${index}`, label: `Bamboo sleeve slat ${index + 1}`, model: system.model }}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
              position={[x, bodyY, z]}
              rotation={[0, -angle, 0]}
            >
              {(isSelected) => (
                <>
                  <boxGeometry args={[0.004, bodyHeight * 0.95, 0.002]} />
                  <BottleMaterial finish={finish} materialSystem={materialSystem} kind={index % 2 ? 'accent' : 'bamboo'} selected={isSelected} />
                </>
              )}
            </SelectableMesh>
          )
        })}
    </group>
  )
}

function Liner({ configuration, dimensions, product, selectedPart, onSelectPart }) {
  const liner = product.options.legs.values[configuration.legs]
  const radius = dimensions.width / 2
  const bodyHeight = dimensions.height * 0.78
  const materialKind =
    configuration.legs === 'glass'
      ? 'liner-glass'
      : configuration.legs === 'bioResin'
        ? 'liner-resin'
        : 'liner-metal'

  return (
    <group>
      <SelectableMesh
        part={{ id: 'inner-liner', label: liner.label, model: liner.model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, bodyHeight + 0.006, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        {() => (
          <>
            <torusGeometry args={[radius * 0.72, 0.005, 12, 48]} />
            <BottleMaterial finish={{ color: liner.color, accent: liner.color }} materialSystem="liner" kind={materialKind} />
          </>
        )}
      </SelectableMesh>
      <SelectableMesh
        part={{ id: 'liner-core', label: `${liner.label} visible core`, model: liner.model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, bodyHeight / 2, 0]}
      >
        {() => (
          <>
            <cylinderGeometry args={[radius * 0.68, radius * 0.68, bodyHeight * 0.94, 48, 1, false]} />
            <BottleMaterial finish={{ color: liner.color, accent: liner.color }} materialSystem="liner" kind={materialKind} />
          </>
        )}
      </SelectableMesh>
    </group>
  )
}

function Cap({ configuration, dimensions, product, finish, selectedPart, onSelectPart, exploded }) {
  const cap = product.options.handle.values[configuration.handle]
  const materialSystem = configuration.door
  const radius = dimensions.width / 2
  const bodyHeight = dimensions.height * 0.78
  const capHeight = dimensions.height * 0.14
  const capY = bodyHeight + capHeight / 2 + (exploded ? 0.025 : 0)

  return (
    <group>
      <SelectableMesh
        part={{ id: 'cap', label: cap.label, model: cap.model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, capY, 0]}
      >
        {(isSelected) => (
          <>
            <cylinderGeometry args={[radius * 0.78, radius * 0.86, capHeight, 48]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>
      <SelectableMesh
        part={{ id: 'seal', label: 'Food-safe cap seal', model: cap.model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, bodyHeight + 0.004, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        {() => (
          <>
            <torusGeometry args={[radius * 0.74, 0.0032, 8, 48]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} kind="seal" />
          </>
        )}
      </SelectableMesh>

      {configuration.handle === 'sportCap' && (
        <SelectableMesh
          part={{ id: 'sport-spout', label: 'Flip drinking spout', model: cap.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, capY + capHeight * 0.55, radius * 0.18]}
          rotation={[0.25, 0, 0]}
        >
          {(isSelected) => (
            <>
              <boxGeometry args={[radius * 0.7, capHeight * 0.32, radius * 0.28]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
            </>
          )}
        </SelectableMesh>
      )}

      {configuration.handle === 'filterCap' && (
        <SelectableMesh
          part={{ id: 'filter-mount', label: 'Tea filter mount', model: cap.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, bodyHeight - 0.018, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          {() => (
            <>
              <torusGeometry args={[radius * 0.48, 0.0022, 8, 36]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} kind="liner-metal" />
            </>
          )}
        </SelectableMesh>
      )}
    </group>
  )
}

function AddOns({ configuration, dimensions, product, finish, selectedPart, onSelectPart }) {
  const materialSystem = configuration.door
  const radius = dimensions.width / 2
  const bodyHeight = dimensions.height * 0.78

  return (
    <group>
      {configuration.addOns.carryLoop && (
        <SelectableMesh
          part={{ id: 'carry-loop', label: product.addOns.carryLoop.label, model: product.addOns.carryLoop.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, bodyHeight + dimensions.height * 0.23, 0]}
          rotation={[0, 0, 0]}
        >
          {(isSelected) => (
            <>
              <torusGeometry args={[radius * 0.52, 0.0038, 10, 42]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
            </>
          )}
        </SelectableMesh>
      )}

      {configuration.addOns.teaInfuser && (
        <SelectableMesh
          part={{ id: 'tea-infuser', label: product.addOns.teaInfuser.label, model: product.addOns.teaInfuser.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, bodyHeight * 0.72, 0]}
        >
          {() => (
            <>
              <cylinderGeometry args={[radius * 0.4, radius * 0.4, bodyHeight * 0.3, 24, 1, true]} />
              <meshStandardMaterial color="#b7beb9" roughness={0.32} metalness={0.72} wireframe />
            </>
          )}
        </SelectableMesh>
      )}

      {configuration.addOns.measurementMarks &&
        Array.from({ length: 5 }, (_, index) => (
          <SelectableMesh
            key={`mark-${index}`}
            part={{ id: `measurement-${index}`, label: `Measurement mark ${index + 1}`, model: product.addOns.measurementMarks.model }}
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[radius + 0.002, bodyHeight * (0.22 + index * 0.12), 0]}
            rotation={[0, 0, 0]}
          >
            {() => (
              <>
                <boxGeometry args={[0.0015, 0.0018, index % 2 === 0 ? 0.022 : 0.014]} />
                <BottleMaterial finish={finish} materialSystem={materialSystem} kind="mark" />
              </>
            )}
          </SelectableMesh>
        ))}

      {configuration.addOns.engraving && (
        <Text
          position={[0, bodyHeight * 0.48, radius + 0.0035]}
          rotation={[0, 0, 0]}
          fontSize={dimensions.height * 0.055}
          color={finish.id === 'black' ? '#d8bd80' : '#3b271a'}
          anchorX="center"
          anchorY="middle"
          onClick={(event) => {
            event.stopPropagation()
            onSelectPart({
              id: 'engraving',
              label: product.addOns.engraving.label,
              model: product.addOns.engraving.model,
            })
          }}
        >
          BAMBUS
        </Text>
      )}
    </group>
  )
}

function BambooBottlePreview({ configuration, selectedPart, onSelectPart, exploded = false }) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const finish = product.options.finish.values[configuration.finish]
  const dimensions = size.dimensions

  return (
    <group
      position={[0, 0, 0]}
      onPointerMissed={() => {
        onSelectPart(null)
        document.body.style.cursor = 'default'
      }}
    >
      <Liner
        configuration={configuration}
        dimensions={dimensions}
        product={product}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
      />
      <OuterBottle
        configuration={configuration}
        dimensions={dimensions}
        product={product}
        finish={finish}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        exploded={exploded}
      />
      <Cap
        configuration={configuration}
        dimensions={dimensions}
        product={product}
        finish={finish}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        exploded={exploded}
      />
      <AddOns
        configuration={configuration}
        dimensions={dimensions}
        product={product}
        finish={finish}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
      />
    </group>
  )
}

function BambooChairPreview({ configuration, selectedPart, onSelectPart, exploded = false }) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const finish = product.options.finish.values[configuration.finish]
  const dimensions = size.dimensions
  const materialSystem = configuration.door
  const seatY = dimensions.height * 0.48
  const seatWidth = dimensions.width
  const seatDepth = dimensions.depth * 0.72
  const backHeight = dimensions.height * 0.44
  const legHeight = seatY
  const legSpread = exploded ? 0.04 : 0
  const radius = materialSystem === 'composite' ? 0.018 : 0.026

  return (
    <group onPointerMissed={() => onSelectPart(null)}>
      <SelectableMesh
        part={{ id: 'chair-seat', label: product.options.handle.values[configuration.handle].label, model: product.options.handle.values[configuration.handle].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, seatY, 0]}
      >
        {(isSelected) => (
          <>
            <boxGeometry args={[seatWidth, configuration.handle === 'cushionSeat' ? 0.075 : 0.045, seatDepth]} />
            {configuration.handle === 'cushionSeat'
              ? <meshStandardMaterial color="#d8c7a6" roughness={0.78} metalness={0} />
              : <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />}
          </>
        )}
      </SelectableMesh>

      {Array.from({ length: configuration.handle === 'wovenSeat' ? 8 : 0 }, (_, index) => (
        <SelectableMesh
          key={`seat-slat-${index}`}
          part={{ id: `seat-slat-${index}`, label: `Woven bamboo seat strip ${index + 1}`, model: product.options.handle.values[configuration.handle].model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[-seatWidth / 2 + 0.06 + index * (seatWidth - 0.12) / 7, seatY + 0.028, 0]}
        >
          {(isSelected) => (
            <>
              <boxGeometry args={[0.014, 0.012, seatDepth * 0.92]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} kind={index % 2 ? 'accent' : 'bamboo'} selected={isSelected} />
            </>
          )}
        </SelectableMesh>
      ))}

      {[
        [-seatWidth / 2 + 0.06, legHeight / 2, -seatDepth / 2 + 0.05],
        [seatWidth / 2 - 0.06, legHeight / 2, -seatDepth / 2 + 0.05],
        [-seatWidth / 2 + 0.06, legHeight / 2, seatDepth / 2 - 0.05],
        [seatWidth / 2 - 0.06, legHeight / 2, seatDepth / 2 - 0.05],
      ].map((position, index) => (
        <SelectableMesh
          key={`chair-leg-${index}`}
          part={{ id: `chair-leg-${index}`, label: `Bamboo chair leg ${index + 1}`, model: product.options.door.values[configuration.door].model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[position[0] + Math.sign(position[0]) * legSpread, position[1], position[2] + Math.sign(position[2]) * legSpread]}
        >
          {(isSelected) => (
            <>
              <cylinderGeometry args={[radius, radius * 0.9, legHeight, 20]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
            </>
          )}
        </SelectableMesh>
      ))}

      <SelectableMesh
        part={{ id: 'chair-back', label: 'Bamboo back rest', model: product.options.door.values[configuration.door].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, seatY + backHeight / 2, -seatDepth / 2 + 0.025 - (exploded ? 0.04 : 0)]}
        rotation={[-0.18, 0, 0]}
      >
        {(isSelected) => (
          <>
            <boxGeometry args={[seatWidth * 0.92, backHeight, 0.045]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      {configuration.addOns.armrests &&
        [-1, 1].map((side) => (
          <SelectableMesh
            key={`arm-${side}`}
            part={{ id: `armrest-${side}`, label: side < 0 ? 'Left curved armrest' : 'Right curved armrest', model: product.addOns.armrests.model }}
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[side * (seatWidth / 2 + 0.012), seatY + 0.12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            {(isSelected) => (
              <>
                <cylinderGeometry args={[0.018, 0.018, seatDepth * 0.92, 18]} />
                <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
              </>
            )}
          </SelectableMesh>
        ))}

      {configuration.addOns.cushion && (
        <SelectableMesh
          part={{ id: 'back-cushion', label: product.addOns.cushion.label, model: product.addOns.cushion.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, seatY + backHeight * 0.55, -seatDepth / 2 + 0.055]}
          rotation={[-0.18, 0, 0]}
        >
          {() => (
            <>
              <boxGeometry args={[seatWidth * 0.78, backHeight * 0.56, 0.05]} />
              <meshStandardMaterial color="#d8c7a6" roughness={0.82} metalness={0} />
            </>
          )}
        </SelectableMesh>
      )}
    </group>
  )
}

function BambooLampPreview({ configuration, selectedPart, onSelectPart, exploded = false }) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const finish = product.options.finish.values[configuration.finish]
  const dimensions = size.dimensions
  const materialSystem = configuration.door
  const shadeRadius = dimensions.width / 2
  const shadeHeight = dimensions.height * 0.38
  const shadeY = dimensions.height - shadeHeight / 2 + (exploded ? 0.035 : 0)
  const stemHeight = dimensions.height * 0.52

  return (
    <group onPointerMissed={() => onSelectPart(null)}>
      <SelectableMesh
        part={{ id: 'lamp-base', label: product.options.legs.values[configuration.legs].label, model: product.options.legs.values[configuration.legs].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, 0.025, 0]}
      >
        {(isSelected) => (
          <>
            <cylinderGeometry args={[shadeRadius * 0.82, shadeRadius * 0.95, 0.05, 48]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      {configuration.legs === 'tripodBase'
        ? [0, 1, 2].map((index) => {
            const angle = index * (Math.PI * 2 / 3)
            return (
              <SelectableMesh
                key={`tripod-${index}`}
                part={{ id: `tripod-${index}`, label: `Tripod bamboo foot ${index + 1}`, model: product.options.legs.values.tripodBase.model }}
                selectedPart={selectedPart}
                onSelectPart={onSelectPart}
                position={[Math.cos(angle) * shadeRadius * 0.34, stemHeight / 2, Math.sin(angle) * shadeRadius * 0.34]}
              >
                {(isSelected) => (
                  <>
                    <cylinderGeometry args={[0.012, 0.015, stemHeight, 14]} />
                    <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
                  </>
                )}
              </SelectableMesh>
            )
          })
        : (
          <SelectableMesh
            part={{ id: 'lamp-stem', label: 'Bamboo lamp stem', model: product.options.legs.values[configuration.legs].model }}
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[0, stemHeight / 2, 0]}
          >
            {(isSelected) => (
              <>
                <cylinderGeometry args={[0.018, 0.022, stemHeight, 18]} />
                <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
              </>
            )}
          </SelectableMesh>
        )}

      <SelectableMesh
        part={{ id: 'lamp-shade', label: product.options.door.values[configuration.door].label, model: product.options.door.values[configuration.door].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, shadeY, 0]}
      >
        {(isSelected) => (
          <>
            <cylinderGeometry args={[shadeRadius, shadeRadius * 0.72, shadeHeight, 48, 1, true]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      {configuration.door === 'sleeve' &&
        Array.from({ length: 14 }, (_, index) => {
          const angle = index * (Math.PI * 2 / 14)
          return (
            <SelectableMesh
              key={`shade-slat-${index}`}
              part={{ id: `shade-slat-${index}`, label: `Bamboo shade slat ${index + 1}`, model: product.options.door.values.sleeve.model }}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
              position={[Math.cos(angle) * shadeRadius, shadeY, Math.sin(angle) * shadeRadius]}
              rotation={[0, -angle, 0]}
            >
              {(isSelected) => (
                <>
                  <boxGeometry args={[0.012, shadeHeight * 0.96, 0.004]} />
                  <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
                </>
              )}
            </SelectableMesh>
          )
        })}

      <pointLight position={[0, shadeY, 0]} intensity={configuration.handle === 'dimmableLed' ? 1.5 : 1.05} color="#ffd27a" />
    </group>
  )
}

function BambooPhoneStandPreview({ configuration, selectedPart, onSelectPart, exploded = false }) {
  const product = getCurrentProduct(configuration)
  const size = product.options.size.values[configuration.size]
  const finish = product.options.finish.values[configuration.finish]
  const dimensions = size.dimensions
  const materialSystem = configuration.door
  const angle = configuration.handle === 'angle60' ? -0.52 : configuration.handle === 'adjustable' ? -0.38 : -0.68

  return (
    <group onPointerMissed={() => onSelectPart(null)}>
      <SelectableMesh
        part={{ id: 'stand-base', label: product.options.legs.values[configuration.legs].label, model: product.options.legs.values[configuration.legs].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, 0.02, 0]}
      >
        {(isSelected) => (
          <>
            <boxGeometry args={[dimensions.width, 0.04, dimensions.depth]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      <SelectableMesh
        part={{ id: 'stand-back', label: product.options.handle.values[configuration.handle].label, model: product.options.handle.values[configuration.handle].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, dimensions.height / 2 + 0.02, -dimensions.depth * 0.14 - (exploded ? 0.025 : 0)]}
        rotation={[angle, 0, 0]}
      >
        {(isSelected) => (
          <>
            <boxGeometry args={[dimensions.width * 0.78, dimensions.height, 0.035]} />
            <BottleMaterial finish={finish} materialSystem={materialSystem} kind="accent" selected={isSelected} />
          </>
        )}
      </SelectableMesh>

      <SelectableMesh
        part={{ id: 'device-slot', label: 'Device slot', model: product.options.legs.values[configuration.legs].model }}
        selectedPart={selectedPart}
        onSelectPart={onSelectPart}
        position={[0, 0.058, dimensions.depth * 0.22]}
      >
        {() => (
          <>
            <boxGeometry args={[dimensions.width * 0.72, 0.018, 0.018]} />
            <meshStandardMaterial color="#2c2117" roughness={0.74} metalness={0} />
          </>
        )}
      </SelectableMesh>

      {configuration.addOns.cableSlot && (
        <SelectableMesh
          part={{ id: 'cable-slot', label: product.addOns.cableSlot.label, model: product.addOns.cableSlot.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[0, 0.062, dimensions.depth * 0.38]}
        >
          {() => (
            <>
              <boxGeometry args={[0.03, 0.02, 0.016]} />
              <meshStandardMaterial color="#151816" roughness={0.8} metalness={0} />
            </>
          )}
        </SelectableMesh>
      )}

      {configuration.addOns.penTray && (
        <SelectableMesh
          part={{ id: 'pen-tray', label: product.addOns.penTray.label, model: product.addOns.penTray.model }}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          position={[dimensions.width * 0.38, 0.065, 0]}
        >
          {(isSelected) => (
            <>
              <boxGeometry args={[0.025, 0.02, dimensions.depth * 0.72]} />
              <BottleMaterial finish={finish} materialSystem={materialSystem} selected={isSelected} />
            </>
          )}
        </SelectableMesh>
      )}
    </group>
  )
}

export default function BambooProductModel(props) {
  const product = getCurrentProduct(props.configuration)

  if (product.id === 'chair') return <BambooChairPreview {...props} />
  if (product.id === 'lamp') return <BambooLampPreview {...props} />
  if (product.id === 'phoneStand') return <BambooPhoneStandPreview {...props} />

  return <BambooBottlePreview {...props} />
}
