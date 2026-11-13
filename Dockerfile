# Stage 1: Build app
FROM node:22-alpine AS builder

WORKDIR /app
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:8081/api/
ARG NEXT_PUBLIC_SEO_AI_BASE_URL=http://localhost:8001
ARG NEXT_PUBLIC_NAMEBANK=
ARG NEXT_PUBLIC_ACCOUNTNAME=
ARG NEXT_PUBLIC_ACCOUNTNUMBER=
ARG NEXT_PUBLIC_EMPLOYEE_SHEET_URL=
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_SEO_AI_BASE_URL=$NEXT_PUBLIC_SEO_AI_BASE_URL \
    NEXT_PUBLIC_NAMEBANK=$NEXT_PUBLIC_NAMEBANK \
    NEXT_PUBLIC_ACCOUNTNAME=$NEXT_PUBLIC_ACCOUNTNAME \
    NEXT_PUBLIC_ACCOUNTNUMBER=$NEXT_PUBLIC_ACCOUNTNUMBER \
    NEXT_PUBLIC_EMPLOYEE_SHEET_URL=$NEXT_PUBLIC_EMPLOYEE_SHEET_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

RUN npm run build

# Stage 2: Run app
FROM node:22-alpine AS runner

ENV NODE_ENV=production

WORKDIR /app

COPY --chown=node:node --from=builder /app/public ./public
COPY --chown=node:node --from=builder /app/.next ./.next
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/package.json ./package.json
COPY --chown=node:node --from=builder /app/next.config.ts ./next.config.ts

USER node

EXPOSE 3000
CMD ["npm", "run", "start"]
