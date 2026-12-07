import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

// Diretório persistido via volume Docker (ver docker-compose.yml) para que
// as imagens sobrevivam a rebuilds do container da API.
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
export const TIPOS_DIR = path.join(UPLOADS_DIR, 'tipos');
export const FOTOS_DIR = path.join(UPLOADS_DIR, 'solicitacoes');
export const LAUDOS_DIR = path.join(UPLOADS_DIR, 'laudos');
export const RELATOS_DIR = path.join(UPLOADS_DIR, 'relatos');

fs.mkdirSync(TIPOS_DIR, { recursive: true });
fs.mkdirSync(FOTOS_DIR, { recursive: true });
fs.mkdirSync(LAUDOS_DIR, { recursive: true });
fs.mkdirSync(RELATOS_DIR, { recursive: true });

const EXTENSOES_IMAGEM: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function criarUploadImagem(destino: string) {
  return multer({
    storage: multer.diskStorage({
      destination: destino,
      filename: (_req, file, cb) => {
        const ext = EXTENSOES_IMAGEM[file.mimetype] ?? '.jpg';
        cb(null, `${crypto.randomUUID()}${ext}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!EXTENSOES_IMAGEM[file.mimetype]) {
        cb(new AppError('Formato de imagem não suportado. Use JPEG, PNG ou WebP.', 422));
        return;
      }
      cb(null, true);
    },
  });
}

export const uploadImagemTipo = criarUploadImagem(TIPOS_DIR);

// Anexo de solicitação: PDF (principal — documentos do SE) ou imagem,
// comprovante de que a ampliação foi autorizada num projeto interno.
const EXTENSOES_ANEXO: Record<string, string> = {
  ...EXTENSOES_IMAGEM,
  'application/pdf': '.pdf',
};

export const uploadAnexoSolicitacao = multer({
  storage: multer.diskStorage({
    destination: FOTOS_DIR,
    filename: (_req, file, cb) => {
      const ext = EXTENSOES_ANEXO[file.mimetype] ?? '.pdf';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!EXTENSOES_ANEXO[file.mimetype]) {
      cb(new AppError('Formato não suportado. Use PDF, JPEG, PNG ou WebP.', 422));
      return;
    }
    cb(null, true);
  },
});

// Fotos do chamado de manutenção civil: até 4 imagens, guardadas junto dos anexos de solicitação
export const MAX_FOTOS_CIVIL = 4;
export const uploadFotosCivil = multer({
  storage: multer.diskStorage({
    destination: FOTOS_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSOES_IMAGEM[file.mimetype] ?? '.jpg'}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_FOTOS_CIVIL },
  fileFilter: (_req, file, cb) => {
    if (!EXTENSOES_IMAGEM[file.mimetype]) {
      cb(new AppError('Formato de imagem não suportado. Use JPEG, PNG ou WebP.', 422));
      return;
    }
    cb(null, true);
  },
});

export const uploadAberturaCivil = multer({
  storage: multer.diskStorage({
    destination: FOTOS_DIR,
    filename: (_req, file, cb) => cb(null, `${file.fieldname === 'artePlaca' ? 'arte-' : ''}${crypto.randomUUID()}${EXTENSOES_ANEXO[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_FOTOS_CIVIL + 1 },
  fileFilter: (_req, file, cb) => {
    const formatos = file.fieldname === 'artePlaca' ? EXTENSOES_ANEXO : EXTENSOES_IMAGEM;
    if (!formatos[file.mimetype]) return cb(new AppError('Use PDF, JPEG, PNG ou WebP para a arte e somente imagens para as fotos.', 422));
    cb(null, true);
  },
});

// Anexos do relato de problema (prints e PDFs). O total por envio fica abaixo do limite do Nginx (10 MB).
export const MAX_ANEXOS_RELATO = 3;
export const uploadAnexosRelato = multer({
  storage: multer.diskStorage({
    destination: RELATOS_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSOES_ANEXO[file.mimetype] ?? '.pdf'}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: MAX_ANEXOS_RELATO },
  fileFilter: (_req, file, cb) => {
    if (!EXTENSOES_ANEXO[file.mimetype]) {
      cb(new AppError('Formato não suportado. Use PDF, JPEG, PNG ou WebP.', 422));
      return;
    }
    cb(null, true);
  },
});

export const uploadLaudoPdf = multer({
  storage: multer.diskStorage({
    destination: LAUDOS_DIR,
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.pdf`),
  }),
  limits: { fileSize: 8_000_000 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(new AppError('Formato de laudo não suportado. Envie um arquivo PDF.', 422));
      return;
    }
    cb(null, true);
  },
});

export function removerImagemTipo(imagemUrl: string | null | undefined) {
  if (!imagemUrl) return;
  const nomeArquivo = path.basename(imagemUrl);
  const caminho = path.join(TIPOS_DIR, nomeArquivo);
  fs.rm(caminho, { force: true }, () => {});
}

/** Remove do disco arquivos que o multer já gravou (ex.: falha depois do upload). */
export async function removerArquivosUpload(arquivos: Express.Multer.File[]) {
  await Promise.all(arquivos.map((a) => fs.promises.rm(a.path, { force: true })));
}

// O MIME declarado pelo cliente é só uma dica: confere os primeiros bytes do
// arquivo gravado (assinatura) e descarta o upload se não for do tipo esperado.
type Formato = 'pdf' | 'jpg' | 'png' | 'webp';

export function detectarFormato(cabecalho: Buffer): Formato | null {
  if (cabecalho.subarray(0, 4).toString('latin1') === '%PDF') return 'pdf';
  if (cabecalho[0] === 0xff && cabecalho[1] === 0xd8 && cabecalho[2] === 0xff) return 'jpg';
  if (cabecalho.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (cabecalho.subarray(0, 4).toString('latin1') === 'RIFF' && cabecalho.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'webp';
  }
  return null;
}

function validarAssinatura(permitidos: Formato[], pdfSomenteNaArte = false) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const arquivos = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat();
    try {
      for (const arquivo of arquivos) {
        const caminho = arquivo.path;
        // caminho gerado pelo multer (UUID em diretório fixo), nunca informado pelo cliente
        // eslint-disable-next-line security/detect-non-literal-fs-filename
        const aberto = await fs.promises.open(caminho, 'r');
        const cabecalho = Buffer.alloc(12);
        await aberto.read(cabecalho, 0, 12, 0);
        await aberto.close();
        const formato = detectarFormato(cabecalho);
        if (!formato || !permitidos.includes(formato) || (pdfSomenteNaArte && formato === 'pdf' && arquivo.fieldname !== 'artePlaca')) {
          // descarta todos os arquivos do pedido: nada fica órfão no disco
          await Promise.all(arquivos.map((a) => fs.promises.rm(a.path, { force: true })));
          throw new AppError('O conteúdo do arquivo não corresponde a um formato permitido.', 422);
        }
      }
      next();
    } catch (erro) {
      next(erro);
    }
  };
}

export const assinaturaImagem = validarAssinatura(['jpg', 'png', 'webp']);
export const assinaturaAnexo = validarAssinatura(['pdf', 'jpg', 'png', 'webp']);
export const assinaturaAberturaCivil = validarAssinatura(['pdf', 'jpg', 'png', 'webp'], true);
export const assinaturaPdf = validarAssinatura(['pdf']);
