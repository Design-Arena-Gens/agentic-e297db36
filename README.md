## Adaptive AI Operator

This project delivers an autonomous console for an AI agent that can plan, reason, and suggest follow-up actions. The UI provides:

- Editable agent objective and persona tone selector
- Mission feed with reasoning artifacts (plan and follow-ups)
- Offline heuristic fallback when an LLM key is not configured

## Local Development

```bash
npm install
npm run dev
```

Navigate to [http://localhost:3000](http://localhost:3000).

### Required environment variables

Create `.env.local` with:

```bash
OPENAI_API_KEY=your-openai-key
# optional override
OPENAI_MODEL=gpt-4o-mini
```

The agent automatically falls back to a heuristic planner if a key is missing.

## Linting & Production Build

```bash
npm run lint
npm run build
npm run start
```

## Deployment

The project is optimised for Vercel. Configure the same environment variables in the Vercel dashboard or via the CLI deploy command.
