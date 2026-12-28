#!/usr/bin/env bash
# Builds the text engine the reader uses: Tesseract 5.5.4 with Leptonica 1.87.0,
# the same versions as the desktop reference, as one WebAssembly file.
set -euo pipefail
cd "$(dirname "$0")"
source emsdk-main/emsdk_env.sh >/dev/null 2>&1
FLAGS="-O3 -msimd128 -msse4.1"
if [ ! -f lept/lib/libleptonica.a ]; then
  emcmake cmake -S leptonica-1.87.0 -B lept-build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DBUILD_PROG=OFF -DSW_BUILD=OFF \
    -DENABLE_ZLIB=OFF -DENABLE_PNG=OFF -DENABLE_GIF=OFF -DENABLE_JPEG=OFF -DENABLE_TIFF=OFF -DENABLE_WEBP=OFF -DENABLE_OPENJPEG=OFF \
    -DCMAKE_C_FLAGS="$FLAGS" -DCMAKE_INSTALL_PREFIX="$PWD/lept"
  nice cmake --build lept-build -j3 --target install
fi
# WebAssembly has no processor to ask, and SIMD is part of this build, so the fast path is chosen here.
grep -q __EMSCRIPTEN__ tesseract-5.5.4/src/arch/simddetect.cpp || \
  sed -i 's|^  // Select code for calculation of dot product based on autodetection.|#if defined(__EMSCRIPTEN__)\n  sse_available_ = true;\n#endif\n&|' tesseract-5.5.4/src/arch/simddetect.cpp
grep -q '!defined(__EMSCRIPTEN__)' tesseract-5.5.4/src/arch/simddetect.cpp || \
  sed -i 's/^#if defined(HAVE_AVX) || defined(HAVE_AVX2) || defined(HAVE_FMA) || defined(HAVE_SSE4_1)$/#if !defined(__EMSCRIPTEN__) \&\& (defined(HAVE_AVX) || defined(HAVE_AVX2) || defined(HAVE_FMA) || defined(HAVE_SSE4_1))/' tesseract-5.5.4/src/arch/simddetect.cpp
emcmake cmake -S tesseract-5.5.4 -B tess-build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DSW_BUILD=OFF \
  -DGRAPHICS_DISABLED=ON -DBUILD_TRAINING_TOOLS=OFF -DDISABLE_TIFF=ON -DDISABLE_ARCHIVE=ON -DDISABLE_CURL=ON -DINSTALL_CONFIGS=OFF -DENABLE_CCACHE=OFF \
  -DHAVE_AVX=OFF -DHAVE_AVX2=OFF -DHAVE_AVX512F=OFF -DHAVE_FMA=OFF -DHAVE_SSE4_1=ON \
  -DLeptonica_DIR="$PWD/lept/lib/cmake/leptonica" -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH -DCMAKE_CXX_FLAGS="$FLAGS" -DCMAKE_INSTALL_PREFIX="$PWD/tess-out"
nice cmake --build tess-build -j3 --target libtesseract
A=$(find tess-build -name 'libtesseract*.a'); L=$(find lept/lib -name 'lib*.a')
E=_malloc,_free
for f in Version BaseAPICreate BaseAPIDelete BaseAPIInit5 BaseAPISetPageSegMode BaseAPISetVariable BaseAPISetImage BaseAPISetSourceResolution BaseAPIGetUTF8Text BaseAPIMeanTextConf BaseAPIGetTsvText BaseAPIClear BaseAPIClearAdaptiveClassifier BaseAPIEnd DeleteText; do E=$E,_Tess$f; done
mkdir -p out
em++ $FLAGS -Wl,--whole-archive $A -Wl,--no-whole-archive $L -o out/tesseract.mjs \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node -sINCOMING_MODULE_JS_API=wasmBinary,print,printErr -sFILESYSTEM=0 -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=33554432 -sMAXIMUM_MEMORY=1073741824 -sSTACK_SIZE=5242880 \
  -sEXPORTED_FUNCTIONS=$E -sEXPORTED_RUNTIME_METHODS=UTF8ToString,stringToUTF8,lengthBytesUTF8,HEAPU8
ls -la out
