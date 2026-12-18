// One H.264 track, constant rate, one chunk. AVC length-prefixed NAL units.
function mux(frames,config,width,height,fps,credits) {
 const u8=(...xs)=>new Uint8Array(xs), str=s=>new TextEncoder().encode(s)
 const u16=n=>u8(n>>8,n), u32=n=>u8(n>>>24,n>>>16,n>>>8,n)
 const zero=n=>new Uint8Array(n), join=(...a)=>new Blob(a)
 const box=(name,...v)=>{let b=join(...v);return join(u32(b.size+8),str(name),b)}
 const full=(name,f,...v)=>box(name,u32(f),...v)
 const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'))
 const mdat=box('mdat',join(...frames.map(f=>f.bytes)))
 if(mdat.size>4000000000||!config)throw Error('无法封装，请尝试分段导出')
 const matrix=join(u32(65536),zero(12),u32(65536),zero(12),u32(1<<30))
 const n=frames.length,scale=fps*1000, duration=n*1000
 const mvhd=full('mvhd',0,zero(8),u32(scale),u32(duration),u32(65536),u16(256),zero(10),matrix,zero(24),u32(2))
 const tkhd=full('tkhd',7,zero(8),u32(1),zero(4),u32(duration),zero(16),matrix,u32(width<<16),u32(height<<16))
 const mdhd=full('mdhd',0,zero(8),u32(scale),u32(duration),u16(0x55c4),zero(2))
 const hdlr=full('hdlr',0,zero(4),str('vide'),zero(12),str('Roam Video\0'))
 const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)))
 const avc=box('avc1',zero(6),u16(1),zero(16),u16(width),u16(height),u32(72<<16),u32(72<<16),zero(4),u16(1),zero(32),u16(24),u16(65535),box('avcC',config))
 const keys=frames.flatMap((f,i)=>f.key?[u32(i+1)]:[])
 const stbl=box('stbl',full('stsd',0,u32(1),avc),full('stts',0,u32(1),u32(n),u32(1000)),
   full('stss',0,u32(keys.length),new Blob(keys)),full('stsc',0,u32(1),u32(1),u32(n),u32(1)),
   full('stsz',0,u32(0),u32(n),new Blob(frames.map(f=>u32(f.bytes.length)))),full('stco',0,u32(1),u32(ftyp.size+8)))
 const minf=box('minf',full('vmhd',1,zero(8)),dinf,stbl)
 const udta=box('udta',full('meta',0,full('hdlr',0,zero(4),str('mdirappl'),zero(9)),box('ilst',join(u32(24+str(credits).length),u8(169,99,109,116),full('data',1,zero(4),str(credits))))))
 const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)),udta)
 return new Blob([ftyp,mdat,moov],{type:'video/mp4'})
}
