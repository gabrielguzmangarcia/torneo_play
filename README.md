# EA SPORTS FC 26 — Torneo Play

Aplicación web full-stack para gestionar torneos caseros presenciales de **EA SPORTS FC 26** con tema oscuro deportivo (ideal para proyectar en TV y registrar marcadores desde el celular).

## Stack Tecnológico
- **Framework:** Next.js (App Router) + TypeScript
- **Estilos:** Tailwind CSS v4 + componentes UI estilo shadcn/ui (Radix UI)
- **Base de Datos:** Neon PostgreSQL + Drizzle ORM (`@neondatabase/serverless`)
- **Validación:** Zod

## Estructura Principal
- `src/db/schema.ts` — Tablas `tournaments`, `stations`, `participants`, `matches`
- `src/db/index.ts` — Cliente `@neondatabase/serverless` + Drizzle
- `src/lib/tournament/` — Algoritmos puros y testeados:
  - `teams.ts` — Catálogo FC 26 (17 clubes 4.5★ base, 5★, Selecciones, Personalizado)
  - `draw.ts` — Sorteo único con Fisher-Yates, reparto por estaciones y re-roll opcional
  - `scheduler.ts` — Round-Robin anti-fatiga (garantiza que ningún jugador dispute 3 partidos seguidos)
  - `standings.ts` — Tablas por grupo, desempate estricto (PTS → DG → GF → Enfrentamiento Directo) y tabla comparativa de mejores terceros
  - `knockout.ts` — Generador de llaves (Cuartos, Semis, Final en consola principal), ida y vuelta sin gol de visitante y ganador por tiempo extra/penales
- `src/app/api/tournaments/` — Endpoints REST validados con Zod
- `src/components/tournament/` — Wizard de creación, ruleta de sorteo, vista multi-consola en vivo, tablas y bracket

## Configuración Local con Neon PostgreSQL

1. Crea un proyecto gratuito en [Neon](https://console.neon.tech) y copia tu cadena de conexión (`Connection string` con `?sslmode=require`).
2. Crea el archivo `.env.local` en la raíz del proyecto (puedes copiar `.env.example`):
   ```env
   DATABASE_URL="postgresql://usuario:password@ep-tu-proyecto.us-east-2.aws.neon.tech/neondb?sslmode=require"
   ```
3. Instala dependencias y empuja el esquema a Neon:
   ```bash
   npm install
   npm run db:push
   ```
4. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## Despliegue en Vercel

1. Sube este repositorio a GitHub/GitLab/Bitbucket.
2. Importa el proyecto en [Vercel](https://vercel.com/new).
3. En **Settings → Environment Variables**, agrega:
   - `DATABASE_URL` = tu cadena de conexión de Neon PostgreSQL (también puedes usar la integración oficial de **Neon** en el Marketplace de Vercel).
4. Asegúrate de haber ejecutado `npm run db:push` contra la base de datos de producción.
5. Haz clic en **Deploy**.
