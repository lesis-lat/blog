TRAP_PATHS = (
    "https://blog\\.lesis\\.lat/internal/.*",
    "https://blog\\.lesis\\.lat/agent-check/.*",
)

NON_HTML_ASSETS = (
    "https://blog\\.lesis\\.lat/.*\\.(?:avif|css|gif|ico|jpe?g|js|mp3|mp4|pdf|png|svg|webm|webp|woff2?)(?:\\?.*)?$"
)


def zap_started(zap, target):
    for pattern in TRAP_PATHS:
        zap.spider.exclude_from_scan(pattern)
        zap.ascan.exclude_from_scan(pattern)

    zap.ascan.exclude_from_scan(NON_HTML_ASSETS)
