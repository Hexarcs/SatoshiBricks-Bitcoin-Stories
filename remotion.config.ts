import {Config} from '@remotion/cli/config';

// Canvas 2D voxel engine: no WebGL required, reliable on headless Debian.
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
// The machine has 4 cores / limited RAM; two parallel tabs keeps renders stable.
Config.setConcurrency(2);
