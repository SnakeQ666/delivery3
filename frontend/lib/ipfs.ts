import { PinataSDK } from 'pinata';

const PINATA_JWT = process.env.NEXT_PUBLIC_PINATA_JWT;
const PINATA_GATEWAY = process.env.NEXT_PUBLIC_PINATA_GATEWAY || 'gateway.pinata.cloud';

// 初始化 Pinata SDK
const pinata = new PinataSDK({
  pinataJwt: PINATA_JWT!,
  pinataGateway: PINATA_GATEWAY,
});

export const uploadToIPFS = async (file: File): Promise<string> => {
  if (!PINATA_JWT) {
    throw new Error('Pinata JWT not configured');
  }

  try {
    // 使用官方 SDK 上传文件
    const upload = await pinata.upload.public.file(file);
    return upload.cid;
  } catch (error) {
    console.error('IPFS upload failed:', error);
    throw error;
  }
};

export const uploadMultipleFiles = async (
  files: File[], 
  onProgress?: (completed: number, total: number) => void
): Promise<string[]> => {
  const hashes: string[] = [];
  
  for (let i = 0; i < files.length; i++) {
    try {
      const hash = await uploadToIPFS(files[i]);
      hashes.push(hash);
      onProgress?.(i + 1, files.length);
    } catch (error) {
      console.error(`Failed to upload file ${i + 1}:`, error);
      // 可以选择继续上传其他文件或抛出错误
      throw error;
    }
  }
  
  return hashes;
};

export const getIPFSURL = async (hash: string): Promise<string> => {
  if (!hash) {
    return '';
  }
  
  try {
    // 使用官方 SDK 的网关转换功能
    const url = await pinata.gateways.public.convert(hash);
    return url;
  } catch (error) {
    console.error('Failed to convert hash to URL:', error);
    // 如果 SDK 失败，回退到手动拼接
    const fallbackUrl = `https://${PINATA_GATEWAY}/ipfs/${hash}`;
    return fallbackUrl;
  }
};

export const getFilePreview = async (hash: string, fileName: string) => {
  const url = await getIPFSURL(hash);
  const extension = fileName.split('.').pop()?.toLowerCase();
  
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '')) {
    return { type: 'image', url };
  } else if (['pdf'].includes(extension || '')) {
    return { type: 'pdf', url };
  } else {
    return { type: 'file', url };
  }
};

export const validateFile = (file: File): boolean => {
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = [
    'image/jpeg', 
    'image/png', 
    'image/gif', 
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  
  if (file.size > maxSize) {
    throw new Error('File too large (max 10MB)');
  }
  
  if (!allowedTypes.includes(file.type)) {
    throw new Error('File type not allowed');
  }
  
  return true;
};
