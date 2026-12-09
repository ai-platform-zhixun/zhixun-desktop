# zx-context

The Zhixun context plugin shows how a conversation uses its context window. Open the Context tab, the Context Insights overview, or `/context` to inspect token usage and session activity.

The Context tab places conversation statistics above the token usage and timing cards.

Open **Plugin settings** on the Context Insights page to change entry visibility and view defaults. Under **Settings → Context Insights**, the same preferences appear in grouped settings cards, including after hiding the Context Insights entry. Changes are saved to the Host settings document.

Zhixun Desktop loads the offline archive declared in its preinstalled plugin manifest. Build the archive from this directory with `npm run pack:offline` using the existing locked dependencies. For a standalone Web profile, register the resulting archive with `dsh plugin --profile web add`.

The plugin keeps the existing profile entry ID, sidebar registration, and storage keys so an upgrade can use saved settings and caches. The package, its client and Host entries, and its HTTP routes use `zx-context`. Preinstalled builds use local Host data for Context Insights and do not fetch update, price, balance, or sponsor data.

Based on the [upstream Context plugin](https://github.com/bowenliang123/dsh-context) by bowenliang123, under the Apache 2.0 license.
