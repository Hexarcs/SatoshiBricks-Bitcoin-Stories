PYTHON ?= python3

.PHONY: help preview final textures clean check

help:
	@echo "O Rei da Impressora — vídeo vertical voxel"
	@echo ""
	@echo "  make preview   -> output/preview_vertical.mp4 (540x960, 24fps) + timeline"
	@echo "  make final     -> output/final_mute.mp4     (1080x1920, 60fps) + timeline"
	@echo "  make textures  -> regenera assets/textures/*.png"
	@echo "  make check     -> checa python/numpy/Pillow/ffmpeg"
	@echo "  make clean     -> apaga preview/final/timeline"

preview:
	$(PYTHON) -m src.render_pipeline --mode preview

final:
	$(PYTHON) -m src.render_pipeline --mode final

textures:
	$(PYTHON) -m src.gen_textures

check:
	@$(PYTHON) -c "import sys, numpy, PIL; print('python', sys.version.split()[0]); print('numpy', numpy.__version__); print('Pillow', PIL.__version__)"
	@ffmpeg -version | head -1
	@ffprobe -version | head -1

clean:
	rm -f output/preview_vertical.mp4 output/final_mute.mp4 output/timeline_markers.json output/timeline_markers_*.json
	rm -rf output/.frames output/.ffmpeg_preview.log output/.ffmpeg_final.log
