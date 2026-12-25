# HR profile 0.1.28 directory prefetch and loading status

English | [中文](portrait-028.zh.md)

## Requirements and implementation

P15, K197, F303 and H091. This extends the [0.1.27 directory and shared snapshots](portrait-027.md). Desktop base 8458e5867, shared plugin d3e6740. See plugins/zx-hr-profile/docs/loading-028.md. Keep hr-studio-027.py and the previous preview. The Windows development preview adds no dependencies and leaves access, Web and production preloads unchanged. The H090 model contract stays unchanged. Displaying status does not call a model.

Scope.tsx preloads the group overview and the first directory page when the workbench opens. RegisterView.tsx reads the shared memory cache or joins the pending request. Returning home keeps valid snapshots for up to five minutes. Closing the workbench releases them. Manual refresh forces a new read. Loading.tsx shows the Zhixun icon with “智能生成中……” after a 160 ms delay with normal motion settings. Empty and failed states remain separate.

H091 still uses the fixed local test identity. After a successful directory request, connectorSession in bridge.mjs keeps the local environment available for up to 300 seconds without sending employee data or polling. It closes on timeout or plugin disposal. Cold starts can still take time. Failure to keep the environment available does not invalidate the response.

## Verification

Type checking and eight targeted tests passed with Node 24.22.2. Standalone Electron at 1366 × 768 covered both themes, the loading indicator, text and dismissal. Delay injection was limited to the indicator test. Prefetch and the first click shared one request. Reopening took 74 ms from click to visible rows. Separate live data checks covered pagination, employee selection, refresh and return. A forced read at cold start took 10163 ms. A page change after 24 idle seconds hit the cache in 555 ms. These are local samples. The Web checkout differs from release-0.0.1. Unreleased.
