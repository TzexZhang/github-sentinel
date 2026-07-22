# Use AWS ECR's Docker Official Images mirror because Docker Hub is unreachable from the deployment network.
FROM public.ecr.aws/docker/library/node:22-alpine AS frontend-build

WORKDIR /src/frontend
RUN corepack enable
# Copy dependency manifests first so source-only changes preserve the dependency layer cache.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . ./
RUN pnpm build

# Keep the runtime image on the same reachable, trusted registry as the frontend build image.
FROM public.ecr.aws/docker/library/nginx:alpine
# Keep the production gateway configuration inside the frontend-owned build context.
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /src/frontend/dist /usr/share/nginx/html/dashboard
