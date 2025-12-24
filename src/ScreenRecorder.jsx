import { useState, useRef, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import './ScreenRecorder.css';

function ScreenRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isSelecting, setIsSelecting] = useState(false);
  const [downloadPath, setDownloadPath] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const videoPreviewRef = useRef(null);
  const currentMimeTypeRef = useRef('');

  useEffect(() => {
    // 获取下载路径
    invoke('get_downloads_path').then((path) => {
      setDownloadPath(path);
    });

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // 开始选择录制区域
  const handleStartSelection = async () => {
    try {
      setIsSelecting(true);

      // 请求屏幕捕获权限
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
          displaySurface: 'monitor',
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        },
      });

      streamRef.current = stream;
      setIsSelecting(false);

      // 显示预览
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play();
      }

      // 监听用户停止共享
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        handleStopRecording();
      });

    } catch (error) {
      console.error('选择屏幕失败:', error);
      setIsSelecting(false);
      alert('选择屏幕失败，请确保授予了屏幕录制权限');
    }
  };

  // 开始录制
  const handleStartRecording = () => {
    if (!streamRef.current) {
      alert('请先选择要录制的屏幕区域');
      return;
    }

    try {
      // 尝试多种编码格式，找到支持的
      let options = { videoBitsPerSecond: 8000000 }; // 8 Mbps 高质量

      const supportedTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm;codecs=h264',
        'video/webm',
        'video/mp4',
      ];

      for (const type of supportedTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          options.mimeType = type;
          currentMimeTypeRef.current = type;
          console.log('使用视频格式:', type);
          break;
        }
      }

      if (!options.mimeType) {
        console.warn('使用默认编码格式');
        currentMimeTypeRef.current = 'video/webm';
      }

      const mediaRecorder = new MediaRecorder(streamRef.current, options);
      mediaRecorderRef.current = mediaRecorder;

      const chunks = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: currentMimeTypeRef.current });
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        saveRecording(blob);
      };

      mediaRecorder.start(1000); // 每秒保存一次数据
      setIsRecording(true);
      setRecordingTime(0);

      // 开始计时
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

    } catch (error) {
      console.error('开始录制失败:', error);
      alert('开始录制失败: ' + error.message);
    }
  };

  // 暂停/恢复录制
  const handlePauseResume = () => {
    if (!mediaRecorderRef.current) return;

    if (isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };

  // 停止录制
  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
  };

  // 保存录制文件
  const saveRecording = async (blob) => {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

      // 根据 MIME 类型确定文件扩展名
      let extension = 'webm';
      if (currentMimeTypeRef.current.includes('mp4')) {
        extension = 'mp4';
      }

      const filename = `screen-recording-${timestamp}.${extension}`;

      // 创建文件链接用于下载
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      console.log(`录制已保存: ${filename}`);
      console.log(`保存路径: ${downloadPath}`);

    } catch (error) {
      console.error('保存录制失败:', error);
      alert('保存录制失败: ' + error.message);
    }
  };

  // 格式化时间
  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="screen-recorder">
      <h1>屏幕录制工具</h1>

      <div className="recorder-controls">
        {!streamRef.current && !isRecording && (
          <button
            onClick={handleStartSelection}
            disabled={isSelecting}
            className="btn btn-primary"
          >
            {isSelecting ? '正在选择...' : '选择录制区域'}
          </button>
        )}

        {streamRef.current && !isRecording && (
          <button onClick={handleStartRecording} className="btn btn-success">
            开始录制
          </button>
        )}

        {isRecording && (
          <>
            <button onClick={handlePauseResume} className="btn btn-warning">
              {isPaused ? '继续录制' : '暂停录制'}
            </button>
            <button onClick={handleStopRecording} className="btn btn-danger">
              停止录制
            </button>
            <div className="recording-time">
              <span className="recording-indicator">●</span>
              {formatTime(recordingTime)}
            </div>
          </>
        )}
      </div>

      {/* 预览区域 */}
      <div className="preview-section">
        {streamRef.current && (
          <div className="video-preview">
            <h3>实时预览</h3>
            <video
              ref={videoPreviewRef}
              autoPlay
              muted
              className="preview-video"
            />
          </div>
        )}

        {recordedVideoUrl && (
          <div className="recorded-preview">
            <h3>录制完成</h3>
            <video
              src={recordedVideoUrl}
              controls
              className="preview-video"
            />
            <p className="save-info">
              视频已保存到下载文件夹
              {downloadPath && <><br /><small>{downloadPath}</small></>}
            </p>
          </div>
        )}
      </div>

      {/* 使用说明 */}
      <div className="instructions">
        <h3>使用说明</h3>
        <ol>
          <li>点击"选择录制区域"按钮</li>
          <li>在弹出的窗口中选择要录制的屏幕、窗口或标签页</li>
          <li>点击"开始录制"开始录制视频</li>
          <li>录制过程中可以暂停/继续</li>
          <li>点击"停止录制"完成录制</li>
          <li>录制的视频将自动下载到您的下载文件夹</li>
        </ol>
      </div>
    </div>
  );
}

export default ScreenRecorder;
