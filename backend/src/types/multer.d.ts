declare namespace Express {
  namespace Multer {
    interface File {
      fieldname: string;
      originalname: string;
      encoding: string;
      mimetype: string;
      size: number;
      destination?: string;
      filename: string;
      path: string;
      buffer: Buffer;
    }
  }

  interface Request {
    file?: Multer.File;
    files?: Multer.File[] | { [fieldname: string]: Multer.File[] };
  }
}

declare module 'multer' {
  import type { Request, RequestHandler } from 'express';

  function multer(options?: multer.Options): multer.Multer;

  namespace multer {
    interface StorageEngine {
      _handleFile(
        req: Request,
        file: Express.Multer.File,
        callback: (error?: any, info?: Partial<Express.Multer.File>) => void
      ): void;
      _removeFile(
        req: Request,
        file: Express.Multer.File,
        callback: (error: Error | null) => void
      ): void;
    }

    interface FileFilterCallback {
      (error: Error): void;
      (error: null, acceptFile: boolean): void;
    }

    interface Options {
      storage?: StorageEngine | any;
      dest?: string;
      limits?: {
        fieldNameSize?: number;
        fieldSize?: number;
        fields?: number;
        fileSize?: number;
        files?: number;
        parts?: number;
        headerPairs?: number;
      };
      fileFilter?: (
        req: Request,
        file: Express.Multer.File,
        callback: FileFilterCallback
      ) => void;
    }

    interface Multer {
      single(fieldName: string): RequestHandler;
      array(fieldName: string, maxCount?: number): RequestHandler;
      fields(fields: ReadonlyArray<{ name: string; maxCount?: number }>): RequestHandler;
      any(): RequestHandler;
      none(): RequestHandler;
    }

    function memoryStorage(): StorageEngine;
    function diskStorage(options: any): StorageEngine;
  }

  export = multer;
}
