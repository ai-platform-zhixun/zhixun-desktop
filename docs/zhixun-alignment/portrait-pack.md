# P15 · Windows packaging for nine HR dimensions

## Requirements
The root pilot command on RC2 and main must build one integrated Windows candidate with both overviews and all nine dimensions without manual assembly. Preserve employee installations, preview data, local photos and explicit test manifests. Reject missing or replaced packages and allow a retry with verified inputs.

## Design
F304 and F305 reuse the combined manifest and isolated output. K197 and K198 pin the tested HR artifacts. F303 and H089 through H091 retain existing permissions and APIs. Builds make no model or data calls. Local portraits are optional. A development package never overwrites the active shortcut.

## Implementation and tests
Test the default and explicit paths, stale artifacts and missing views. Verify client, server and skills in the installer. Build from main in an isolated workspace and test both roles across all 44 combinations. Development acceptance does not imply employee release.
