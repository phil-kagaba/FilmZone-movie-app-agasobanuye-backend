
import express from 'express';
import multer from 'multer';
import cors from 'cors';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

const app = express();
const PORT = 4000;

dotenv.config();
// const STREAMHG_API_KEY = '28808i3qemps5djx0krzg';
const STREAMHG_API_KEY = process.env.STREAMHG_API_KEY;

const upload = multer({ dest: 'uploads/' });

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ Missing videos route (ADD THIS)
app.get('/videos', async (req, res) => {
  try {
    const response = await axios.get(`https://streamhgapi.com/api/file/list?key=${STREAMHG_API_KEY}`);
    res.json(response.data.result.files); // send array of videos to frontend
  } catch (err) {
    console.error('Failed to fetch videos:', err.message);
    res.status(500).json({ error: 'Failed to fetch video list.' });
  }
});

// ✅ Upload route
app.post('/upload', upload.fields([
  { name: 'video', maxCount: 1 },
  { name: 'snapshot', maxCount: 1 }
]), async (req, res) => {
  const videoFile = req.files?.video?.[0];
  const snapshotFile = req.files?.snapshot?.[0];

  if (!videoFile) {
    return res.status(400).json({ success: false, error: 'No video file uploaded. Use field name "video".' });
  }

  console.log('Uploading video:', videoFile.originalname);
  if (snapshotFile) console.log('Snapshot provided:', snapshotFile.originalname);

  let uploadUrl;
  try {
    const serverRes = await axios.get(`https://streamhgapi.com/api/upload/server?key=${STREAMHG_API_KEY}`);
    uploadUrl = serverRes.data.result;
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Failed to get StreamHG upload server.' });
  }

  const form = new FormData();
  form.append('key', STREAMHG_API_KEY);
  form.append('file', fs.createReadStream(path.resolve(videoFile.path)), videoFile.originalname);

  const {
    file_title, file_descr, fld_id, cat_id,
    tags, file_public, file_adult
  } = req.body;

  if (file_title) form.append('file_title', file_title);
  if (file_descr) form.append('file_descr', file_descr);
  if (fld_id) form.append('fld_id', fld_id);
  if (cat_id) form.append('cat_id', cat_id);
  if (tags) form.append('tags', tags);
  if (file_public) form.append('file_public', file_public);
  if (file_adult) form.append('file_adult', file_adult);

  if (snapshotFile) {
    form.append('snapshot', fs.createReadStream(path.resolve(snapshotFile.path)), snapshotFile.originalname);
  }

  try {
    const uploadRes = await axios.post(uploadUrl, form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });

    fs.unlinkSync(videoFile.path);
    if (snapshotFile) fs.unlinkSync(snapshotFile.path);

    console.log('StreamHG Response:', uploadRes.data);

    return res.status(200).json({
      success: true,
      response: uploadRes.data
    });
  } catch (error) {
    fs.unlinkSync(videoFile.path);
    if (snapshotFile) fs.unlinkSync(snapshotFile.path);

    console.error('Upload error:', error.response?.data || error.message);
    return res.status(500).json({
      success: false,
      error: error.response?.data || 'Upload failed.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Uploader running on http://localhost:${PORT}`);
});

