declare module "*.module.scss" {
  const classes: { readonly [key: string]: string };
  export = classes;
}

// For regular SCSS imports (if you have any)
declare module "*.scss" {
  const content: { [key: string]: string };
  export default content;
}

// Keep the .css declarations if you still use plain .css files
declare module "*.module.css" {
  const classes: { [key: string]: string };
  export default classes;
}
declare module "*.css" {
  const content: { [key: string]: string };
  export default content;
}
