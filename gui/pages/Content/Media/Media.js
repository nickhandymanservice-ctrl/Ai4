import React, { useState, useRef, useEffect, useCallback } from 'react';
import styles from './Media.module.css';
import { updateMediaStatus } from "@/app/DashboardService";

export default function Media() {
  const [cameraActive, setCameraActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [micError, setMicError] = useState(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [videoDevices, setVideoDevices] = useState([]);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedVideoDevice, setSelectedVideoDevice] = useState('');
  const [selectedAudioDevice, setSelectedAudioDevice] = useState('');

  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animFrameRef = useRef(null);
  const canvasRef = useRef(null);

  const enumerateDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(d => d.kind === 'videoinput');
      const mics = devices.filter(d => d.kind === 'audioinput');
      setVideoDevices(cameras);
      setAudioDevices(mics);
      if (cameras.length > 0 && !selectedVideoDevice) {
        setSelectedVideoDevice(cameras[0].deviceId);
      }
      if (mics.length > 0 && !selectedAudioDevice) {
        setSelectedAudioDevice(mics[0].deviceId);
      }
    } catch (err) {
      console.error('Failed to enumerate devices:', err);
    }
  }, [selectedVideoDevice, selectedAudioDevice]);

  useEffect(() => {
    enumerateDevices();
  }, [enumerateDevices]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const constraints = {
        video: selectedVideoDevice
          ? { deviceId: { exact: selectedVideoDevice } }
          : true,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      enumerateDevices();
      updateMediaStatus({ camera_active: true, microphone_active: micActive, camera_device: selectedVideoDevice, microphone_device: selectedAudioDevice }).catch(() => {});
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera access denied. Please allow camera permissions in your browser.'
          : err.name === 'NotFoundError'
          ? 'No camera found. Please connect a camera device.'
          : `Camera error: ${err.message}`
      );
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    updateMediaStatus({ camera_active: false, microphone_active: micActive, camera_device: null, microphone_device: selectedAudioDevice }).catch(() => {});
  };

  const drawVisualizer = useCallback(() => {
    const analyser = analyserRef.current;
    const canvas = canvasRef.current;
    if (!analyser || !canvas) return;

    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let x = 0;

      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        const gradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
        gradient.addColorStop(0, '#5B56D2');
        gradient.addColorStop(1, '#48C78E');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
        sum += dataArray[i];
      }

      const avgLevel = sum / bufferLength;
      setAudioLevel(Math.min(100, (avgLevel / 255) * 100 * 2));
    };

    draw();
  }, []);

  const startMicrophone = async () => {
    setMicError(null);
    try {
      const constraints = {
        audio: selectedAudioDevice
          ? { deviceId: { exact: selectedAudioDevice } }
          : true,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      micStreamRef.current = stream;

      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      setMicActive(true);
      enumerateDevices();
      drawVisualizer();
      updateMediaStatus({ camera_active: cameraActive, microphone_active: true, camera_device: selectedVideoDevice, microphone_device: selectedAudioDevice }).catch(() => {});
    } catch (err) {
      console.error('Microphone access error:', err);
      setMicError(
        err.name === 'NotAllowedError'
          ? 'Microphone access denied. Please allow microphone permissions in your browser.'
          : err.name === 'NotFoundError'
          ? 'No microphone found. Please connect a microphone device.'
          : `Microphone error: ${err.message}`
      );
    }
  };

  const stopMicrophone = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
    setAudioLevel(0);
    updateMediaStatus({ camera_active: cameraActive, microphone_active: false, camera_device: selectedVideoDevice, microphone_device: null }).catch(() => {});
  };

  useEffect(() => {
    return () => {
      stopCamera();
      stopMicrophone();
    };
  }, []);

  const handleVideoDeviceChange = (e) => {
    setSelectedVideoDevice(e.target.value);
    if (cameraActive) {
      stopCamera();
      setTimeout(() => startCamera(), 100);
    }
  };

  const handleAudioDeviceChange = (e) => {
    setSelectedAudioDevice(e.target.value);
    if (micActive) {
      stopMicrophone();
      setTimeout(() => startMicrophone(), 100);
    }
  };

  return (
    <div className={styles.media_container}>
      <div className={styles.media_header}>
        <span className={styles.media_title}>Camera & Microphone Monitor</span>
      </div>

      <div className={styles.media_grid}>
        {/* Camera Section */}
        <div className={styles.video_section}>
          <div className={styles.section_title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Camera</span>
            <span className={`${styles.status_badge} ${cameraActive ? styles.status_active : styles.status_inactive}`}>
              <span className={`${styles.status_dot} ${cameraActive ? styles.status_dot_active : styles.status_dot_inactive}`}></span>
              {cameraActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className={styles.video_preview}>
            {cameraActive ? (
              <video ref={videoRef} autoPlay playsInline muted />
            ) : (
              <div className={styles.video_placeholder}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="1.5">
                  <path d="M23 7l-7 5 7 5V7z" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
                <span>Camera is off</span>
              </div>
            )}
          </div>

          {cameraError && <div className={styles.error_message}>{cameraError}</div>}

          <div className={styles.controls}>
            {!cameraActive ? (
              <button className={styles.btn_enable} onClick={startCamera}>
                Enable Camera
              </button>
            ) : (
              <button className={styles.btn_disable} onClick={stopCamera}>
                Disable Camera
              </button>
            )}
          </div>

          <div className={styles.device_select_wrapper}>
            <div className={styles.device_select_label}>Camera Device</div>
            <select
              className={styles.device_select}
              value={selectedVideoDevice}
              onChange={handleVideoDeviceChange}
            >
              {videoDevices.length === 0 && <option value="">No cameras found</option>}
              {videoDevices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Camera ${videoDevices.indexOf(device) + 1}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Microphone Section */}
        <div className={styles.audio_section}>
          <div className={styles.section_title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Microphone</span>
            <span className={`${styles.status_badge} ${micActive ? styles.status_active : styles.status_inactive}`}>
              <span className={`${styles.status_dot} ${micActive ? styles.status_dot_active : styles.status_dot_inactive}`}></span>
              {micActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className={styles.audio_visualizer}>
            <canvas ref={canvasRef} width={600} height={80} />
          </div>

          <div className={styles.audio_level_bar}>
            <div
              className={styles.audio_level_fill}
              style={{ width: `${audioLevel}%` }}
            />
          </div>
          <div className={styles.audio_level_label}>
            Input Level: {Math.round(audioLevel)}%
          </div>

          {micError && <div className={styles.error_message}>{micError}</div>}

          <div className={styles.controls}>
            {!micActive ? (
              <button className={styles.btn_enable} onClick={startMicrophone}>
                Enable Microphone
              </button>
            ) : (
              <button className={styles.btn_disable} onClick={stopMicrophone}>
                Disable Microphone
              </button>
            )}
          </div>

          <div className={styles.device_select_wrapper}>
            <div className={styles.device_select_label}>Microphone Device</div>
            <select
              className={styles.device_select}
              value={selectedAudioDevice}
              onChange={handleAudioDeviceChange}
            >
              {audioDevices.length === 0 && <option value="">No microphones found</option>}
              {audioDevices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Microphone ${audioDevices.indexOf(device) + 1}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className={styles.info_panel}>
        <div className={styles.info_title}>About Media Monitor</div>
        <div className={styles.info_text}>
          This panel lets you enable your camera and microphone to monitor your environment.
          Video and audio streams are processed locally in your browser.
          Agents can use the Camera and Microphone tools to capture snapshots or audio
          for analysis when these devices are active.
        </div>
      </div>
    </div>
  );
}
