import {PDFDocument,PDFName,PDFRawStream,PDFArray,PDFNumber,PDFDict,PDFRef,PDFBool,decodePDFRawStream} from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerCode from './worker.txt';
import wasm from './node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm';
import Q from './qpdf-patched.cjs';
let wasmURL;
globalThis.PDFX={PDFDocument,PDFName,PDFRawStream,PDFArray,PDFNumber,PDFDict,PDFRef,PDFBool,decodePDFRawStream,
  open:data=>{if(!pdfjs.GlobalWorkerOptions.workerPort)pdfjs.GlobalWorkerOptions.workerPort=new Worker(URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'})));
    return pdfjs.getDocument({data,isEvalSupported:false,enableXfa:false,verbosity:0})},
  qpdf:print=>{wasmURL=wasmURL||URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));return Q({locateFile:()=>wasmURL,print})}};
