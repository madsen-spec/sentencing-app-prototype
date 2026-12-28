#!/usr/bin/env bash
# Builds opencv-python 4.11.0.86 for Pyodide 314 (cp314-cp314-pyemscripten_2026_0_wasm32)
# without FFmpeg, libwebp and libtiff, from the recipe that made the published wheel.
#
#   ./build.sh [folder]      folder: an empty or new one; default ./build beside this script
#
# Needs: bash, git, curl, uv, tar, a C runtime for the downloaded tools. About 4 GB of disk.
# Hosts: github.com (and its release assets), pypi.org, files.pythonhosted.org, storage.googleapis.com.
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
WORK=$(mkdir -p "${1:-$HERE/build}" && cd "${1:-$HERE/build}" && pwd)
JOBS=${JOBS:-2}

PYTHON=3.14.6
RECIPES=fc8587207ecbf0fb54305d5da25ab7ed70f126d3        # pyodide-recipes, tag 314-20260911
PYODIDE_BUILD=26a30ea0c7274d0f99220c5d54e8938a28afb46c  # its pyodide-build submodule, 0.37.1.dev9
EMSCRIPTEN=5.0.3
XBUILDENV=314.0.6
XBUILDENV_SHA=ecb70cc4ab73898fb4eeacb95c042bdb773bea95db500599ade2b29ca321c549
XBUILDENV_URL=https://github.com/pyodide/pyodide/releases/download/$XBUILDENV/xbuildenv-$XBUILDENV.tar.bz2

# The low priority holds for everything started below.
renice -n 10 $$ >/dev/null
cd "$WORK"
export XDG_CACHE_HOME=$WORK/cache UV_CACHE_DIR=$WORK/cache/uv PIP_CACHE_DIR=$WORK/cache/pip
export UV_PYTHON_INSTALL_DIR=$WORK/python
export UV_PYTHON_INSTALL_MIRROR=https://github.com/astral-sh/python-build-standalone/releases/download

echo "== recipe"
if [ ! -d recipes ]; then
  git clone --quiet --filter=blob:none --no-checkout https://github.com/pyodide/pyodide-recipes.git recipes
  git -C recipes checkout --quiet $RECIPES
  git -C recipes submodule --quiet update --init pyodide-build
  [ "$(git -C recipes/pyodide-build rev-parse HEAD)" = $PYODIDE_BUILD ]
  git -C recipes apply --verbose - <<'PATCH'
diff --git a/packages/opencv-python/extras/build_args.sh b/packages/opencv-python/extras/build_args.sh
index 0a70ae4..8d1ba46 100755
--- a/packages/opencv-python/extras/build_args.sh
+++ b/packages/opencv-python/extras/build_args.sh
@@ -8,36 +8,33 @@ export CMAKE_ARGS=" \
 -DPYTHON3_NUMPY_INCLUDE_DIRS=$NUMPY_INCLUDE_DIR \
 -DOPENCV_PYTHON_SKIP_LINKER_EXCLUDE_LIBS=TRUE \
 \
--DWITH_ADE=ON \
+-DWITH_ADE=OFF \
 -DWITH_JPEG=ON \
 -DWITH_PNG=ON \
--DWITH_WEBP=ON \
+-DWITH_WEBP=OFF \
 -DBUILD_WEBP=OFF \
--DWEBP_INCLUDE_DIR=$WASM_LIBRARY_DIR/include \
--DWEBP_LIBRARY=$WASM_LIBRARY_DIR/lib/libwebp.a \
--DWITH_TIFF=ON \
+-DWITH_TIFF=OFF \
 -DBUILD_TIFF=OFF \
--DTIFF_INCLUDE_DIR=$WASM_LIBRARY_DIR/include \
--DTIFF_LIBRARY=$WASM_LIBRARY_DIR/lib/libtiff.a \
 \
 -DBUILD_opencv_python3=ON \
 -DBUILD_opencv_world=ON \
 -DBUILD_opencv_imgcodecs=ON \
--DBUILD_opencv_videoio=ON \
--DBUILD_opencv_gapi=ON \
--DBUILD_opencv_photo=ON \
--DBUILD_opencv_stitching=ON \
--DBUILD_opencv_highgui=ON \
--DBUILD_opencv_features2d=ON \
--DBUILD_opencv_flann=ON \
--DBUILD_opencv_calib3d=ON \
+-DBUILD_opencv_videoio=OFF \
+-DBUILD_opencv_video=OFF \
+-DBUILD_opencv_gapi=OFF \
+-DBUILD_opencv_photo=OFF \
+-DBUILD_opencv_stitching=OFF \
+-DBUILD_opencv_highgui=OFF \
+-DBUILD_opencv_features2d=OFF \
+-DBUILD_opencv_flann=OFF \
+-DBUILD_opencv_calib3d=OFF \
 -DBUILD_opencv_dnn=ON \
--DBUILD_opencv_ml=ON \
--DBUILD_opencv_objdetect=ON \
+-DBUILD_opencv_ml=OFF \
+-DBUILD_opencv_objdetect=OFF \
 -DWITH_OPENCL=OFF \
 -DOPENCV_DNN_OPENCL=OFF \
 -DWITH_PROTOBUF=ON \
--DWITH_FFMPEG=ON \
+-DWITH_FFMPEG=OFF \
 \
 -DPYTHON3_EXECUTABLE=python \
 -DPYTHON3_LIMITED_API=ON \
diff --git a/packages/opencv-python/meta.yaml b/packages/opencv-python/meta.yaml
index 250b0e2..f025be0 100644
--- a/packages/opencv-python/meta.yaml
+++ b/packages/opencv-python/meta.yaml
@@ -11,25 +11,23 @@ about:
 source:
   url: https://files.pythonhosted.org/packages/17/06/68c27a523103dad5837dc5b87e71285280c4f098c60e4fe8a8db6486ab09/opencv-python-4.11.0.86.tar.gz
   sha256: 03d60ccae62304860d232272e4a4fda93c39d595780cb40b161b310244b736a4
+  patches:
+    - patches/0002-Typing-stubs-without-features2d.patch
   extras:
     - [extras/OpenCVFindLibsGrfmt.cmake, opencv/cmake/OpenCVFindLibsGrfmt.cmake]
-    - [
-        extras/detect_ffmpeg.cmake,
-        opencv/modules/videoio/cmake/detect_ffmpeg.cmake,
-      ]
 
 requirements:
   run:
     - numpy
   host:
-    - libffmpeg
-    - libwebp
-    - libtiff
     - setuptools
   constraint:
     # ImportError: The 'wheel.bdist_wheel' module has been removed.
     # Please update your setuptools to v70.1 or later.
     - wheel < 0.46.1
+    # scikit-build 1.0 no longer has skbuild.cmaker.CMaker, which setup.py uses.
+    # The published wheel names skbuild 0.19.1 as its generator.
+    - scikit-build == 0.19.1
 build:
   cxxflags: |
     -s USE_ZLIB=1
@@ -52,6 +50,8 @@ build:
     # export VERBOSE=1
 
     export NUMPY_INCLUDE_DIR="$HOSTINSTALLDIR/lib/python$PYMAJOR.$PYMINOR/site-packages/numpy/_core/include/"
-    export FFMPEG_ROOT="$WASM_LIBRARY_DIR"
+
+    # In the build of all recipes, other packages have put these in the cache already.
+    embuilder build zlib libjpeg libpng-legacysjlj --pic
 
     source $PKGDIR/extras/build_args.sh
diff --git a/packages/opencv-python/patches/0002-Typing-stubs-without-features2d.patch b/packages/opencv-python/patches/0002-Typing-stubs-without-features2d.patch
new file mode 100644
index 0000000..0d0b2e5
--- /dev/null
+++ b/packages/opencv-python/patches/0002-Typing-stubs-without-features2d.patch
@@ -0,0 +1,22 @@
+The type stubs name Feature2D also when the module features2d is not built. No effect on compiled code.
+
+--- a/opencv/modules/python/src2/typing_stubs_generation/predefined_types.py
++++ b/opencv/modules/python/src2/typing_stubs_generation/predefined_types.py
+@@ -113,11 +113,14 @@
+     AliasTypeNode.sequence_("Vec6f", PrimitiveTypeNode.float_(),
+                             doc="Required length is 6"),
+     AliasTypeNode.class_("FeatureDetector", "Feature2D",
+-                         export_name="FeatureDetector"),
++                         export_name="FeatureDetector",
++                         required_modules=("features2d",)),
+     AliasTypeNode.class_("DescriptorExtractor", "Feature2D",
+-                         export_name="DescriptorExtractor"),
++                         export_name="DescriptorExtractor",
++                         required_modules=("features2d",)),
+     AliasTypeNode.class_("FeatureExtractor", "Feature2D",
+-                         export_name="FeatureExtractor"),
++                         export_name="FeatureExtractor",
++                         required_modules=("features2d",)),
+     AliasTypeNode.array_ref_("Matx33f",
+                              array_ref_name="NumPyArrayFloat32",
+                              shape=(3, 3),
PATCH
fi

echo "== host Python and build tools"
if [ ! -x venv/bin/pyodide ]; then
  uv venv --quiet --python $PYTHON --python-preference only-managed --seed venv
  cat > host.txt <<'PINS'
attrs==26.1.0
auditwheel_emscripten==0.2.5
build==1.5.0
cattrs==26.2.1
certifi==2026.11.20
charset-normalizer==3.5.3
click==8.5.1
cmake==3.31.10
distlib==0.4.5
filelock==4.7.0
idna==3.22
leb128==1.0.9
markdown-it-py==4.4.0
mdurl==0.1.2
ninja==1.13.0
packaging==26.4
pip==26.3.1
platformdirs==4.16.0
Pygments==2.21.1
pyodide-cli==0.5.0
pyodide-lock==0.2.1
pyproject_hooks==1.3.3
python-discovery==1.9.16
requests==2.34.2
rich==15.0.0
ruamel.yaml==0.19.1
typing_extensions==4.16.0
urllib3==2.8.1
virtualenv==21.19.0
wheel==0.48.0
PINS
  uv pip install --quiet --python venv/bin/python -r host.txt ./recipes/pyodide-build
fi
export PATH=$WORK/venv/bin:$PATH VIRTUAL_ENV=$WORK/venv

echo "== Pyodide build environment $XBUILDENV"
if ! ls -d cache/pyodide-build/.pyodide-xbuildenv-*/xbuildenv >/dev/null 2>&1; then
  curl -fsSL "$XBUILDENV_URL" | sha256sum | grep -q "^$XBUILDENV_SHA "
  # By address, because the index of versions (pyodide.github.io) may not be reachable.
  pyodide xbuildenv install --url "$XBUILDENV_URL"
fi
PYODIDE_ROOT_DIR=$(pyodide config get pyodide_root)
[ "$(pyodide config get emscripten_version)" = $EMSCRIPTEN ]

echo "== Emscripten $EMSCRIPTEN with the patches of Pyodide"
if [ ! -f emsdk/.ready ]; then
  rm -rf emsdk
  git clone --quiet --depth 1 --branch $EMSCRIPTEN https://github.com/emscripten-core/emsdk.git emsdk 2>/dev/null
  ./emsdk/emsdk install $EMSCRIPTEN > emsdk.log 2>&1
  for p in "$PYODIDE_ROOT_DIR"/emsdk/patches/*.patch; do
    (cd emsdk/upstream/emscripten && GIT_DIR=. git apply --verbose "$p")
  done
  ./emsdk/emsdk activate $EMSCRIPTEN >> emsdk.log 2>&1
  touch emsdk/.ready
fi
set +u; source emsdk/emsdk_env.sh >/dev/null 2>&1; set -u
# A short path from here on. pyodide-build takes uv when it finds it, and uv does not read
# PIP_CONSTRAINT, so the constraints of the recipe would be lost. The CI of the recipes has no uv.
export PATH=$WORK/venv/bin:$WORK/emsdk:$WORK/emsdk/upstream/emscripten:/usr/bin:/bin
if command -v uv >/dev/null; then echo "uv must not be in /usr/bin or /bin for this step"; exit 1; fi
emcc --version | head -1

echo "== wheel"
export PYODIDE_JOBS=$JOBS CMAKE_BUILD_PARALLEL_LEVEL=$JOBS EMCC_CORES=$JOBS BINARYEN_CORES=$JOBS
# The build notes the time in cv2.getBuildInformation(); this fixes it to the date of the recipe.
export SOURCE_DATE_EPOCH=$(git -C recipes show -s --format=%ct $RECIPES)
cd recipes
pyodide build-recipes-no-deps opencv-python --force-rebuild > "$WORK/opencv.log" 2>&1 || { tail -60 "$WORK/opencv.log"; exit 1; }
cd "$WORK"
mkdir -p out
cp recipes/packages/opencv-python/dist/*.whl out/
ls -l out/*.whl
sha256sum out/*.whl
