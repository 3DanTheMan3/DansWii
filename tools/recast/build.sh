#!/bin/bash
# builds nav.wasm from the unchanged Recast Navigation source with nothing but clang
cd "$(dirname "$0")"; S=${1:-/home/claude/recast-src/rn}
clang++ --target=wasm32 -Oz -flto -std=c++17 -fno-exceptions -fno-rtti -fno-builtin -ffunction-sections -DNDEBUG -DDT_VIRTUAL_QUERYFILTER -nostdlibinc -Iinc -I$S/Recast/Include -I$S/Detour/Include -I$S/DetourCrowd/Include -nostdlib -Wl,--no-entry,--gc-sections,--strip-all,-z,stack-size=262144,--initial-memory=2097152,--lto-O2 nav.cpp $S/Recast/Source/*.cpp $S/Detour/Source/*.cpp $S/DetourCrowd/Source/DetourObstacleAvoidance.cpp -o nav.wasm
