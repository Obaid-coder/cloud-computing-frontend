import React, { useState } from 'react';
import axios from 'axios';
import SparkMD5 from 'spark-md5';
import './App.css';

// Using a consistent Base URL
// This checks if there is a Vercel environment variable, otherwise uses localhost
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:5000/api';

function App() {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);

  // Function to trigger file download from server
  const downloadFile = async (hash) => {
  try {
    setStatus('Generating secure download link...');
    const response = await axios.get(`${API_BASE_URL}/download/${hash}`);
    
    // If your backend sends a direct S3 URL
    if (response.data.downloadUrl) {
      window.open(response.data.downloadUrl, '_blank');
      setStatus('Download started.');
    } else {
      // Fallback if your backend still uses the old streaming method
      window.open(`${API_BASE_URL}/download/${hash}`, '_blank');
    }
  } catch (error) {
    console.error("Download link error:", error);
    setStatus('Error retrieving file.');
  }
};

  // Function to remove file from cloud
  const handleRemove = async (hash) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/remove`, {
        hash,
        userId: 'user_123'
      });

      // Update local UI state to remove the item from the list
      setUploadedFiles((prev) => prev.filter(f => f.hash !== hash));
      setStatus(response.data.message);
    } catch (error) {
      console.error("Removal Error:", error);
      setStatus('Error removing file.');
    }
  };

  const calculateHash = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const hash = SparkMD5.ArrayBuffer.hash(e.target.result);
        resolve(hash);
      };
      reader.readAsArrayBuffer(file);
    });
  };

  const handleUpload = async () => {
    if (!file) return;

    try {
      setStatus('Calculating Hash...');
      const hash = await calculateHash(file);

      // Step 1: Check for duplication
      const checkResponse = await axios.post(`${API_BASE_URL}/check-hash`, {
        hash,
        fileName: file.name,
        userId: 'user_123'
      });

      if (checkResponse.data.duplicated) {
        setStatus('Instant Upload: File already existed in cloud.');
      } else {
        // Step 2: Actual Upload for unique files
        const formData = new FormData();
        formData.append('file', file);
        formData.append('userId', 'user_123');
        formData.append('hash', hash);

        setStatus('Uploading unique file...');
        await axios.post(`${API_BASE_URL}/upload`, formData);
        setStatus('Upload Complete.');
      }

      // Add to list only if not already in the local view
      setUploadedFiles((prev) => {
        if (prev.find(f => f.hash === hash)) return prev;
        return [...prev, { name: file.name, hash: hash }];
      });

    } catch (error) {
      console.error("Upload Error:", error);
      setStatus('Error connecting to server.');
    }
  };

  return (
    <div className="container">
      <h1>Cloud Vault</h1>
      <p className="subtitle">Secure, deduplicated storage</p>

      <div className="upload-section">
        <input type="file" onChange={(e) => setFile(e.target.files[0])} />
      </div>

      <button
        className="btn-primary"
        onClick={handleUpload}
        disabled={!file || status.includes('Calculating') || status.includes('Uploading')}
      >
        {status.includes('Uploading') ? 'Uploading...' : 'Upload to Cloud'}
      </button>

      {status && (
        <div className={`status-box ${status.includes('Complete') || status.includes('Instant') ? 'status-success' : ''}`}>
          {status}
        </div>
      )}

      {uploadedFiles.length > 0 && (
        <div className="file-list-container">
          <h3>Recent Uploads</h3>
          <ul className="file-list">
            {uploadedFiles.map((f, index) => (
              <li key={index} className="file-item">
                <div className="file-info">
                  <span className="file-name">{f.name}</span>
                  <span className="file-hash">MD5: {f.hash.substring(0, 8)}...</span>
                </div>
                <div className="action-btns">
                  <button
                    className="btn-small btn-outline"
                    onClick={() => downloadFile(f.hash)}
                  >
                    Download
                  </button>
                  <button
                    className="btn-small btn-outline btn-danger"
                    onClick={() => handleRemove(f.hash)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;