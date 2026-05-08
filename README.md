# Bambus Studio

An AI-assisted 3D product concept tool for designing products with bamboo.

Users can describe a bamboo product idea, generate a valid configuration, compare bamboo material systems, view a live procedural 3D preview, estimate cost, and download a concept picture/spec package.

Example prompts:

```text
I need to use bambus to make a water bottle and I want to see all possible bamboo materials, how it will look, and the cost.
```

```text
Design a charred bamboo lounge chair with woven cane seat, armrests, outdoor coating, and a back cushion.
```

```text
Create a bamboo desk lamp with a slatted shade, dimmable warm LED, cable wrap, and natural finish.
```

## Current products

- Bamboo Water Bottle
- Bamboo Lounge Chair
- Bamboo Table Lamp
- Bamboo Phone Stand

## AI workflow

- Offline intent engine works without an API key.
- Optional Gemini API key can generate richer structured product concepts.
- Generated AI output includes:
  - selected product configuration
  - image generation prompt
  - procedural 3D preview
  - GLB model plan
  - concept picture download
  - quote/spec JSON export

For production, move AI calls to a backend so API keys are not exposed in the browser.

## Run locally

```bash
npm install
npm run dev
```

Open the Vite URL, usually:

```text
http://localhost:5173/
```

## Build

```bash
npm run build
```

## Next step

Replace procedural placeholder geometry with modular GLB parts exported from Blender:

```text
/models/bambus/
  bottle/
  chair/
  lamp/
  phone-stand/
```
