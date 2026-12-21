# Bible Web (Next.js) — 生产镜像（构建上下文为仓库根目录）
ARG NODE_BASE_IMAGE=swr.cn-north-4.myhuaweicloud.com/ddn-k8s/docker.io/library/node:20-alpine

FROM ${NODE_BASE_IMAGE} AS deps
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci \
  && node -e "const s=require('next/package.json').version; const v=s.split('.').map(Number); \
     const floors=[[15,0,5],[15,1,9],[15,2,6],[15,3,6],[15,4,8],[15,5,7],[16,0,7]]; \
     const ok=floors.some(([M,m,p])=>v[0]>M||(v[0]===M&&(v[1]>m||(v[1]===m&&v[2]>=p)))); \
     if(!ok){console.error('CVE-2025-55182: next not patched, got '+s); process.exit(1)}"

FROM ${NODE_BASE_IMAGE} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY apps/web/ ./
COPY shared/ /shared/
COPY data/illustrations /app/public/illustrations
ARG NEXT_PUBLIC_API_BASE=https://2sc.prestoai.cn
ARG NEXT_PUBLIC_APP_VERSION=dev
ARG NEXT_PUBLIC_BASE_PATH=
ENV NEXT_PUBLIC_API_BASE=$NEXT_PUBLIC_API_BASE
ENV NEXT_PUBLIC_APP_VERSION=$NEXT_PUBLIC_APP_VERSION
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
# 每次发版把 SW CACHE 绑到构建版本：旧客户端 activate 时删除陈旧 Cache Storage
RUN set -eux; \
  V="${NEXT_PUBLIC_APP_VERSION:-dev}"; \
  SAFE="$(printf '%s' "$V" | tr -c 'A-Za-z0-9._-' '-' | sed 's/-\+/-/g;s/^-//;s/-$//')"; \
  SAFE="${SAFE:-dev}"; \
  sed -i "s|const CACHE = 'presto-bible-[^']*'|const CACHE = 'presto-bible-${SAFE}'|" public/sw.js; \
  grep -F "const CACHE = 'presto-bible-${SAFE}'" public/sw.js
# 编译 Next 需要较大堆；勿复用运行时 WEB_NODE_OPTIONS=384（compose 仅作用于 web 容器，但若宿主 export 了 NODE_OPTIONS 会传入 build）
ARG WEB_BUILD_NODE_OPTIONS=--max-old-space-size=3072
ENV NODE_OPTIONS=$WEB_BUILD_NODE_OPTIONS
RUN npm run build

FROM ${NODE_BASE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# standalone 镜像必须包含 .next/static，否则页面无样式
RUN test -n "$(ls -1 .next/static/css/*.css 2>/dev/null | head -1)"

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
