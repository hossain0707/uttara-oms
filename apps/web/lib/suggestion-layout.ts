export type Viewport = {left:number;top:number;width:number;height:number};
export function suggestionLayout(rect:{left:number;top:number;bottom:number;width:number}, viewport:Viewport) {
 const leftEdge=viewport.left+8,topEdge=viewport.top+8,rightEdge=viewport.left+viewport.width-8,bottomEdge=viewport.top+viewport.height-8;
 if(rect.bottom<topEdge||rect.top>bottomEdge||viewport.width<32)return null;
 const below=Math.max(0,bottomEdge-rect.bottom-6),above=Math.max(0,rect.top-topEdge-6);
 const upward=below<180&&above>below,height=Math.min(320,upward?above:below);
 if(height<48)return null;
 const width=Math.min(rect.width,rightEdge-leftEdge);
 return {left:Math.max(leftEdge,Math.min(rect.left,rightEdge-width)),top:upward?rect.top-6:rect.bottom+6,transform:upward?"translateY(-100%)":undefined,width,maxHeight:height};
}
